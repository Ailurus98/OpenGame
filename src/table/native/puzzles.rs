use super::*;
fn cell(m: &Value, n: usize) -> Result<usize> {
    Ok(n * index(&m["row"], n)? + index(&m["col"], n)?)
}

fn eliminate(r: &mut Round, alive: impl Iterator<Item = bool>) {
    let survivors: Vec<_> = alive
        .enumerate()
        .filter_map(|(i, a)| a.then_some(i))
        .collect();
    match survivors.as_slice() {
        [] => r.winner = Some(-2),
        [last] => r.win(*last),
        _ => {}
    }
}
type Grid = [[u8; 9]; 9];
// Compute candidates from visible cells only. Use the same solver to test
// uniqueness during generation and independently solve a bot's board.
fn choice(grid: &Grid) -> Option<(usize, u16)> {
    let mut rows = [0; 9];
    let mut cols = [0; 9];
    let mut boxes = [0; 9];
    for (y, row) in grid.iter().enumerate() {
        for (x, &v) in row.iter().enumerate() {
            let bit = 1u16 << v;
            rows[y] |= bit;
            cols[x] |= bit;
            boxes[y / 3 * 3 + x / 3] |= bit
        }
    }
    (0..81)
        .filter(|i| grid[i / 9][i % 9] == 0)
        .map(|i| {
            let mask = 0x3feu16 & !(rows[i / 9] | cols[i % 9] | boxes[i / 27 * 3 + i % 9 / 3]);
            (i, mask)
        })
        .min_by_key(|(_, mask)| mask.count_ones())
}

fn solve(grid: &mut Grid, limit: usize, first: &mut Grid, budget: &mut usize) -> usize {
    // On exhaustion, conservatively reject the proposed clue removal.
    if *budget == 0 {
        return limit;
    }
    *budget -= 1;
    let Some((i, mut mask)) = choice(grid) else {
        *first = *grid;
        return 1;
    };
    let mut count = 0;
    while mask != 0 && count < limit {
        grid[i / 9][i % 9] = mask.trailing_zeros() as u8;
        mask &= mask - 1;
        count += solve(grid, limit - count, first, budget);
    }
    grid[i / 9][i % 9] = 0;
    count
}

fn order() -> Vec<usize> {
    let mut groups = [0, 1, 2];
    shuffle(&mut groups);
    groups
        .into_iter()
        .flat_map(|g| {
            let mut a = [3 * g, 3 * g + 1, 3 * g + 2];
            shuffle(&mut a);
            a
        })
        .collect()
}

#[derive(Serialize, Deserialize)]
pub(super) struct Sudoku {
    puzzle: Grid,
    solution: Grid,
    boards: Vec<Grid>,
    lives: Vec<usize>,
    hints: Vec<usize>,
    counts: Vec<usize>,
    blanks: usize,
    start: u64,
}

impl Play for Sudoku {
    fn deal(_: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        let rows = order();
        let cols = order();
        let mut digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        shuffle(&mut digits);
        let solution: Grid = std::array::from_fn(|y| {
            std::array::from_fn(|x| digits[(3 * rows[y] + rows[y] / 3 + cols[x]) % 9])
        });
        let mut puzzle = solution;
        let mut cells: Vec<_> = (0..81).collect();
        shuffle(&mut cells);
        let mut blanks = 0;
        for i in cells {
            puzzle[i / 9][i % 9] = 0;
            if solve(&mut puzzle, 2, &mut [[0; 9]; 9], &mut 2000) == 1 {
                blanks += 1;
                if blanks == 45 {
                    break;
                }
            } else {
                puzzle[i / 9][i % 9] = solution[i / 9][i % 9]
            }
        }
        Self {
            solution,
            puzzle,
            boards: vec![puzzle; r.n()],
            lives: vec![3; r.n()],
            hints: vec![3; r.n()],
            counts: vec![0; r.n()],
            blanks,
            start: now(),
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        check(self.lives[p] > 0)?;
        let board = &mut self.boards[p];
        let i = if kind(m) == "hint" {
            check(self.hints[p] > 0)?;
            let i = (0..81)
                .filter(|i| board[i / 9][i % 9] == 0)
                .choose(&mut rand::thread_rng())
                .ok_or(INVALID)?;
            self.hints[p] -= 1;
            i
        } else {
            let i = cell(m, 9)?;
            let val = index(&m["val"], 10)?;
            check(val != 0 && board[i / 9][i % 9] == 0)?;
            if self.solution[i / 9][i % 9] != val as u8 {
                self.lives[p] -= 1;
                if self.lives[p] == 0 {
                    eliminate(r, self.lives.iter().map(|&x| x > 0))
                }
                return Ok(());
            }
            i
        };
        board[i / 9][i % 9] = self.solution[i / 9][i % 9];
        self.counts[p] += 1;
        if self.counts[p] == self.blanks {
            r.win(p)
        }
        Ok(())
    }
    fn view(&self, _: &str, _: &Round, p: usize) -> Value {
        let board: Vec<Vec<_>> = (0..9)
            .map(|y| {
                (0..9)
                    .map(|x| {
                        let given = self.puzzle[y][x] != 0;
                        let value = self.boards[p][y][x];
                        json!({"given":given,"value":value,"mineFill":!given&&value!=0})
                    })
                    .collect()
            })
            .collect();
        json!({
            "board": board,
            "doneCount": self.counts[p],
            "blanks": self.blanks,
            "lives": self.lives[p],
            "eliminated": self.lives[p]==0,
            "hints": self.hints[p],
            "startTime": self.start
        })
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        if self.lives[p] == 0 {
            return None;
        }
        let mut grid = self.boards[p];
        let (i, _) = choice(&grid)?;
        let mut first = grid;
        if solve(&mut grid, 1, &mut first, &mut 5000) == 0 || first[i / 9][i % 9] == 0 {
            return None;
        }
        Some(json!({"row":i/9,"col":i%9,"val":first[i/9][i%9]}))
    }
}

#[derive(Serialize, Deserialize, Clone, Default)]
struct Square {
    mine: bool,
    shown: bool,
    flag: bool,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Mines {
    fields: Vec<Vec<Square>>,
    counts: Vec<usize>,
    alive: Vec<bool>,
}

fn near(i: usize) -> impl Iterator<Item = usize> {
    let y = i / 10;
    let x = i % 10;
    (y.saturating_sub(1)..=(y + 1).min(9))
        .flat_map(move |a| (x.saturating_sub(1)..=(x + 1).min(9)).map(move |b| 10 * a + b))
        .filter(move |&j| j != i)
}

fn adjacent(b: &[Square], i: usize) -> usize {
    near(i).filter(|&j| b[j].mine).count()
}

impl Play for Mines {
    fn deal(_: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        let mut field = vec![Square::default(); 100];
        for square in &mut field[..15] {
            square.mine = true
        }
        shuffle(&mut field);
        Self {
            fields: vec![field; r.n()],
            counts: vec![0; r.n()],
            alive: vec![true; r.n()],
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let i = cell(m, 10)?;
        let b = &mut self.fields[p];
        check(self.alive[p])?;
        if m["action"] == "flag" {
            check(!b[i].shown)?;
            b[i].flag = !b[i].flag;
            return Ok(());
        }
        check(m["action"] == "reveal" && !b[i].flag)?;
        let mut queue = vec![i];
        if b[i].shown {
            let count = adjacent(b, i);
            if count == 0 || count != near(i).filter(|&j| b[j].flag).count() {
                return Ok(());
            }
            queue = near(i).collect()
        } else if self.counts[p] == 0 {
            let mut safe = vec![i];
            safe.extend(near(i));
            let mut free: Vec<_> = (0..100)
                .filter(|&j| !safe.contains(&j) && !b[j].mine)
                .collect();
            shuffle(&mut free);
            for j in safe {
                if b[j].mine {
                    b[j].mine = false;
                    b[free.pop().unwrap()].mine = true
                }
            }
        }
        while let Some(j) = queue.pop() {
            if b[j].shown || b[j].flag {
                continue;
            }
            b[j].shown = true;
            if b[j].mine {
                self.alive[p] = false;
                eliminate(r, self.alive.iter().copied());
                return Ok(());
            }
            self.counts[p] += 1;
            if adjacent(b, j) == 0 {
                queue.extend(near(j))
            }
        }
        if self.counts[p] == 85 {
            r.win(p)
        }
        Ok(())
    }
    fn view(&self, _: &str, r: &Round, p: usize) -> Value {
        let b = &self.fields[p];
        let board: Vec<Vec<_>> = b
            .chunks(10)
            .enumerate()
            .map(|(y, row)| {
                row.iter()
                    .enumerate()
                    .map(|(x, c)| {
                        let count = if c.shown && !c.mine {
                            adjacent(b, y * 10 + x)
                        } else {
                            0
                        };
                        json!({
                            "mine": c.mine && (c.shown || r.winner.is_some()),
                            "revealed": c.shown,
                            "flagged": c.flag,
                            "adjacent": count,
                            "exploded": c.shown && c.mine
                        })
                    })
                    .collect()
            })
            .collect();
        json!({
            "board": board, "rows": 10, "cols": 10, "mineCount": 15,
            "safeCells": 85, "alive": self.alive, "cellsRevealed": self.counts
        })
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        if !self.alive[p] {
            return None;
        }
        let b = &self.fields[p];
        let i = (0..100)
            .filter(|&i| !b[i].shown && !b[i].flag)
            .max_by_key(|&i| {
                let weight: i32 = near(i)
                    .filter(|&j| b[j].shown)
                    .map(|j| 2 - adjacent(b, j) as i32)
                    .sum();
                (weight, random(1000))
            })?;
        Some(json!({"action":"reveal","row":i/10,"col":i%10}))
    }
}
