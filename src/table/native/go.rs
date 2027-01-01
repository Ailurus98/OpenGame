use super::*;
use std::collections::BTreeSet;
#[derive(Serialize, Deserialize)]
pub(super) struct Go {
    board: Vec<usize>,
    captures: [usize; 2],
    ko: Option<usize>,
    passes: usize,
    marked: BTreeSet<usize>,
    accepted: [bool; 2],
    result: Option<[f64; 2]>,
}

fn neighbors(i: usize) -> impl Iterator<Item = usize> {
    [i.wrapping_sub(1), i + 1, i.wrapping_sub(9), i + 9]
        .into_iter()
        .filter(move |&j| j < 81 && (j % 9).abs_diff(i % 9) <= 1)
}

fn coord(i: usize) -> Value {
    json!({"row":i/9,"col":i%9})
}

fn group(b: &[usize], i: usize) -> (Vec<usize>, BTreeSet<usize>) {
    let mut cells = vec![i];
    let mut edge = BTreeSet::new();
    let mut k = 0;
    while k < cells.len() {
        for j in neighbors(cells[k]) {
            if b[j] != b[i] {
                edge.insert(j);
            } else if !cells.contains(&j) {
                cells.push(j)
            }
        }
        k += 1
    }
    (cells, edge)
}

impl Go {
    fn place(&self, i: usize, p: usize) -> Option<(Vec<usize>, usize, Option<usize>)> {
        if self.board[i] != 0 || self.ko == Some(i) {
            return None;
        }
        let mut b = self.board.clone();
        b[i] = p + 1;
        let mut removed = vec![];
        for j in neighbors(i) {
            if b[j] != 2 - p {
                continue;
            }
            let (stones, edge) = group(&b, j);
            if edge.iter().all(|&x| b[x] != 0) {
                for x in stones {
                    b[x] = 0;
                    removed.push(x)
                }
            }
        }
        let (stones, edge) = group(&b, i);
        let liberties = edge.iter().filter(|&&x| b[x] == 0).count();
        if liberties == 0 {
            return None;
        }
        let ko = if removed.len() == 1 && stones.len() == 1 && liberties == 1 {
            Some(removed[0])
        } else {
            None
        };
        Some((b, removed.len(), ko))
    }
    fn finish(&mut self, r: &mut Round) {
        for &i in &self.marked {
            self.captures[2 - self.board[i]] += 1;
            self.board[i] = 0
        }
        self.marked.clear();
        self.accepted = [false; 2];
        self.passes = 0;
        let mut seen = [false; 81];
        let mut score = [-7.5, 0.0];
        for i in 0..81 {
            if seen[i] {
                continue;
            }
            if self.board[i] != 0 {
                score[self.board[i] - 1] += 1.0;
                continue;
            }
            let (cells, edge) = group(&self.board, i);
            for &x in &cells {
                seen[x] = true
            }
            if let Some(&j) = edge.first() {
                if edge.iter().all(|&x| self.board[x] == self.board[j]) {
                    score[self.board[j] - 1] += cells.len() as f64
                }
            }
        }
        r.win(usize::from(score[1] > score[0]));
        self.result = Some(score)
    }
}

impl Play for Go {
    fn deal(_: &str, _: &mut Round, _: &[usize]) -> Self {
        Self {
            board: vec![0; 81],
            captures: [0; 2],
            ko: None,
            passes: 0,
            marked: BTreeSet::new(),
            accepted: [false; 2],
            result: None,
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let cell = || -> Result<usize> { Ok(index(&m["row"], 9)? * 9 + index(&m["col"], 9)?) };
        if self.passes == 2 {
            match kind(m) {
                "mark" => {
                    let i = cell()?;
                    check(self.board[i] != 0)?;
                    let erase = self.marked.contains(&i);
                    for j in group(&self.board, i).0 {
                        if erase {
                            self.marked.remove(&j);
                        } else {
                            self.marked.insert(j);
                        }
                    }
                    self.accepted = [false; 2];
                }
                "accept" => {
                    self.accepted[p] = true;
                    if self.accepted == [true; 2] {
                        self.finish(r)
                    }
                }
                "resume" => {
                    self.marked.clear();
                    self.accepted = [false; 2];
                    self.passes = 0;
                    r.step += 1
                }
                _ => return Err(INVALID),
            }
        } else {
            check(r.turn == p as i64 && !matches!(kind(m), "mark" | "resume" | "accept"))?;

            if m["pass"] == true {
                self.ko = None;
                self.passes += 1;
                r.step += 1
            } else {
                let (board, count, ko) = self.place(cell()?, p).ok_or(INVALID)?;
                self.board = board;
                self.ko = ko;
                self.captures[p] += count;
                self.passes = 0;
                r.step += 1;
                if r.step >= 200 {
                    self.finish(r)
                }
            }
        }
        r.next(p);
        Ok(())
    }
    fn view(&self, _: &str, _: &Round, _: usize) -> Value {
        let scores = self
            .result
            .map(|[black, white]| json!({"black": black, "white": white}));
        json!({
            "board": self.board.chunks(9).collect::<Vec<_>>(),
            "captures": self.captures,
            "phase": if self.passes == 2 { "scoring" } else { "playing" },
            "accepted": self.accepted,
            "deadMarks": self.marked.iter().copied().map(coord).collect::<Vec<_>>(),
            "koPoint": self.ko.map(coord),
            "consecutivePasses": self.passes,
            "finalScores": scores
        })
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        if self.passes == 2 {
            return (!self.accepted[p]).then(|| json!({"type":"accept"}));
        }
        if self.passes == 0 && self.board.iter().filter(|&&x| x != 0).count() <= 55 {
            let mut a: Vec<_> = (0..81).collect();
            shuffle(&mut a);
            if let Some(i) = a.into_iter().find(|&i| self.place(i, p).is_some()) {
                return Some(coord(i));
            }
        }
        Some(json!({"pass":true}))
    }
}
