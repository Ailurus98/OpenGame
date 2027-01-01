use super::*;
#[derive(Serialize, Deserialize, Clone, Copy)]
struct Piece {
    side: usize,
    king: bool,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Checkers {
    cells: Vec<Option<Piece>>,
    forced: Option<usize>,
    history: Vec<String>,
    quiet: usize,
}
struct Jump {
    from: usize,
    to: usize,
    capture: Option<usize>,
}

fn coord(i: usize) -> Value {
    json!({"row":i/8,"col":i%8})
}

fn read(v: &Value) -> Result<usize> {
    Ok(8 * index(&v["row"], 8)? + index(&v["col"], 8)?)
}

impl Jump {
    fn wire(&self) -> Value {
        json!({
            "from": coord(self.from),
            "to": coord(self.to),
            "captures": self.capture.into_iter().map(coord).collect::<Vec<_>>()
        })
    }
}

fn offset(i: usize, dy: isize, dx: isize) -> Option<usize> {
    let y = (i / 8).checked_add_signed(dy)?;
    let x = (i % 8).checked_add_signed(dx)?;
    (x < 8 && y < 8).then_some(8 * y + x)
}

impl Checkers {
    fn moves(&self, p: usize) -> Vec<Jump> {
        let mut jumps = vec![];
        let mut steps = vec![];
        for (from, piece) in self.cells.iter().enumerate() {
            let Some(piece) = piece else { continue };
            if piece.side != p || self.forced.is_some_and(|i| i != from) {
                continue;
            }
            for dy in [-1, 1] {
                if !piece.king && ((dy == 1) != (p == 1)) {
                    continue;
                }
                for dx in [-1, 1] {
                    let Some(mid) = offset(from, dy, dx) else {
                        continue;
                    };
                    match self.cells[mid] {
                        None if self.forced.is_none() => steps.push(Jump {
                            from,
                            to: mid,
                            capture: None,
                        }),
                        Some(other) if other.side != p => {
                            if let Some(to) =
                                offset(mid, dy, dx).filter(|&to| self.cells[to].is_none())
                            {
                                jumps.push(Jump {
                                    from,
                                    to,
                                    capture: Some(mid),
                                })
                            }
                        }
                        _ => {}
                    }
                }
            }
        }
        if jumps.is_empty() {
            steps
        } else {
            jumps
        }
    }
}

impl Play for Checkers {
    fn deal(_: &str, _: &mut Round, _: &[usize]) -> Self {
        let cells = (0..64)
            .map(|i| {
                let row = i / 8;
                ((row + i % 8) % 2 == 1 && !(3..5).contains(&row)).then_some(Piece {
                    side: usize::from(row < 3),
                    king: false,
                })
            })
            .collect();
        Self {
            cells,
            forced: None,
            history: vec![],
            quiet: 0,
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let from = read(&m["from"])?;
        let to = read(&m["to"])?;
        let mv = self
            .moves(p)
            .into_iter()
            .find(|a| a.from == from && a.to == to)
            .ok_or(INVALID)?;
        let mut piece = self.cells[from].take().unwrap();
        if let Some(mid) = mv.capture {
            self.cells[mid] = None
        }
        if mv.capture.is_some() || !piece.king {
            self.history.clear();
            self.quiet = 0;
        } else {
            self.quiet += 1;
        }
        let crowned = !piece.king && to / 8 == 7 * p;
        piece.king |= crowned;
        self.cells[to] = Some(piece);
        r.step += 1;
        if mv.capture.is_some() && !crowned {
            self.forced = Some(to);
            if !self.moves(p).is_empty() {
                return Ok(());
            }
        }
        self.forced = None;
        r.next(p);
        if self.moves(1 - p).is_empty() {
            r.win(p);
            return Ok(());
        }
        let mut position = r.turn.to_string();
        for c in &self.cells {
            position.push(c.map_or('.', |c| {
                ['r', 'b', 'R', 'B'][c.side + 2 * usize::from(c.king)]
            }))
        }
        if self.history.iter().filter(|s| **s == position).count() >= 2 || self.quiet >= 80 {
            r.winner = Some(-1)
        }
        self.history.push(position);
        Ok(())
    }
    fn view(&self, _: &str, r: &Round, p: usize) -> Value {
        let board: Vec<Vec<_>> = self
            .cells
            .chunks(8)
            .map(|row| {
                row.iter()
                    .map(|c| c.map(|t| json!({"side":t.side,"type":if t.king{"k"}else{"m"}})))
                    .collect()
            })
            .collect();
        let moves = if r.turn == p as i64 && r.winner.is_none() {
            self.moves(p)
        } else {
            vec![]
        };
        json!({
            "board": board,
            "mustCapture": self.forced.is_some(),
            "legalMoves": moves.iter().map(Jump::wire).collect::<Vec<_>>()
        })
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        self.moves(p)
            .choose(&mut rand::thread_rng())
            .map(Jump::wire)
    }
}
