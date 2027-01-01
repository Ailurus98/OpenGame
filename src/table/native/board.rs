use super::*;
const AXES: [(isize, isize); 4] = [(0, 1), (1, 0), (1, 1), (1, -1)];
#[derive(Serialize, Deserialize)]
pub(super) struct Board {
    cells: Vec<Vec<Option<usize>>>,
    goal: usize,
    last: Option<(usize, usize)>,
}

impl Board {
    fn ray(
        &self,
        (y, x): (usize, usize),
        (dy, dx): (isize, isize),
    ) -> impl Iterator<Item = (usize, usize)> + '_ {
        (1..)
            .map(move |k| {
                (
                    (y as isize + k * dy) as usize,
                    (x as isize + k * dx) as usize,
                )
            })
            .take_while(|&(y, x)| y < self.cells.len() && x < self.cells[0].len())
    }
    fn span(&self, pos: (usize, usize), (y, x): (isize, isize), p: usize) -> usize {
        1 + [(y, x), (-y, -x)]
            .into_iter()
            .map(|d| {
                self.ray(pos, d)
                    .take_while(|&(a, b)| self.cells[a][b] == Some(p))
                    .count()
            })
            .sum::<usize>()
    }
    fn flips(&self, pos: (usize, usize), p: usize) -> Vec<(usize, usize)> {
        let mut all = vec![];
        for (y, x) in AXES {
            for d in [(y, x), (-y, -x)] {
                let start = all.len();
                let mut closed = false;
                for (a, b) in self.ray(pos, d) {
                    match self.cells[a][b] {
                        Some(q) if q != p => all.push((a, b)),
                        v => {
                            closed = v == Some(p);
                            break;
                        }
                    }
                }
                if !closed {
                    all.truncate(start)
                }
            }
        }
        all
    }
    fn empty(&self) -> impl Iterator<Item = (usize, usize)> + '_ {
        self.cells.iter().enumerate().flat_map(|(y, row)| {
            row.iter()
                .enumerate()
                .filter_map(move |(x, c)| c.is_none().then_some((y, x)))
        })
    }
    fn legal(&self, p: usize) -> impl Iterator<Item = ((usize, usize), usize)> + '_ {
        self.empty().filter_map(move |pos| {
            let n = self.flips(pos, p).len();
            (n > 0).then_some((pos, n))
        })
    }
}

impl Play for Board {
    fn deal(id: &str, r: &mut Round, _: &[usize]) -> Self {
        let (h, w, goal) = match id {
            "tictactoe" => (3, 3, 3),
            "connect4" => (6, 7, 4),
            "gomoku" => (15, 15, 5),
            _ => (8, 8, 0),
        };
        let mut cells = vec![vec![None; w]; h];
        if goal == 0 {
            for (i, j) in [(3, 3), (3, 4), (4, 3), (4, 4)] {
                cells[i][j] = Some(usize::from(i == j))
            }
            r.scores.fill(2)
        }
        Self {
            cells,
            goal,
            last: None,
        }
    }
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let (y, x) = if id == "tictactoe" {
            let c = index(&m["cell"], 9)?;
            (c / 3, c % 3)
        } else {
            let x = index(&m["col"], self.cells[0].len())?;
            let y = if id == "connect4" {
                self.cells
                    .iter()
                    .rposition(|a| a[x].is_none())
                    .ok_or(INVALID)?
            } else {
                index(&m["row"], self.cells.len())?
            };
            (y, x)
        };
        check(self.cells[y][x].is_none())?;
        if self.goal == 0 {
            let flips = self.flips((y, x), p);
            check(!flips.is_empty())?;
            r.scores[p] += flips.len() as i64 + 1;
            r.scores[1 - p] -= flips.len() as i64;
            for (a, b) in flips {
                self.cells[a][b] = Some(p)
            }
        }
        self.cells[y][x] = Some(p);
        self.last = Some((y, x));
        r.step += 1;
        if self.goal == 0 {
            if self.legal(1 - p).next().is_some() {
                r.next(p)
            } else if self.legal(p).next().is_none() {
                r.score()
            }
        } else if AXES
            .into_iter()
            .any(|d| self.span((y, x), d, p) >= self.goal)
        {
            r.win(p)
        } else if self.empty().next().is_none() {
            r.winner = Some(-1)
        } else {
            r.next(p)
        }
        Ok(())
    }
    fn view(&self, id: &str, r: &Round, p: usize) -> Value {
        let mut v = json!({"lastMove":self.last.map(|(row,col)|json!({"row":row,"col":col}))});
        v["board"] = if id == "tictactoe" {
            json!(self.cells.iter().flatten().collect::<Vec<_>>())
        } else {
            json!(self.cells)
        };
        if self.goal == 0 {
            v["scores"] = json!(r.scores);
            v["legalMoves"] = if r.turn == p as i64 && r.winner.is_none() {
                Value::Array(
                    self.legal(p)
                        .map(|((row, col), _)| json!({"row":row,"col":col}))
                        .collect(),
                )
            } else {
                json!([])
            }
        }
        v
    }
    fn bot(&self, id: &str, _: &Round, p: usize) -> Option<Value> {
        let (row, col) = if self.goal == 0 {
            self.legal(p).max_by_key(|(_, n)| *n)?.0
        } else {
            self.empty()
                .filter(|&(y, x)| id != "connect4" || y == 5 || self.cells[y + 1][x].is_some())
                .max_by_key(|&pos| {
                    let center = (self.cells.len() / 2, self.cells[0].len() / 2);
                    let mut weight = 50 + random(20)
                        - 3 * pos.1.abs_diff(center.1)
                        - 2 * pos.0.abs_diff(center.0);
                    for d in AXES {
                        for (who, factor) in [(p, 20), (1 - p, 13)] {
                            let len = self.span(pos, d, who);
                            weight += factor
                                * if len >= self.goal {
                                    100000
                                } else {
                                    5usize.pow(len as u32)
                                }
                        }
                    }
                    weight
                })?
        };
        Some(json!({"row":row,"col":col,"cell":row*3+col}))
    }
}
