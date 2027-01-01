use super::*;
#[derive(Serialize, Deserialize)]
struct Move {
    pawn: usize,
    boost: bool,
    end: i32,
    capture: Vec<(usize, usize)>,
    safe: bool,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Ludo {
    pawns: Vec<[i32; 4]>,
    boosts: Vec<usize>,
    die: i32,
    rolls: usize,
    sixes: usize,
    tries: usize,
    legal: Vec<Move>,
}

impl Ludo {
    fn spot(&self, p: usize, d: i32) -> Option<i32> {
        let lane = if self.pawns.len() == 2 { 2 * p } else { p };
        (0..=50).contains(&d).then_some((d + 13 * lane as i32) % 52)
    }
    fn options(&self, p: usize) -> Vec<Move> {
        let mut moves = vec![];
        for (pawn, &d) in self.pawns[p].iter().enumerate() {
            for boost in [false, true] {
                if boost && (self.boosts[p] == 0 || d < 0) {
                    continue;
                }
                let end = if d < 0 {
                    if self.die != 6 {
                        continue;
                    }
                    0
                } else {
                    d + self.die + 2 * i32::from(boost)
                };
                if end > 56 {
                    continue;
                }
                let spot = self.spot(p, end);
                let safe = spot.is_none_or(|x| matches!(x % 13, 0 | 8));
                let mut capture = vec![];
                if !safe {
                    for (j, row) in self.pawns.iter().enumerate() {
                        if j == p {
                            continue;
                        }
                        for (i, &x) in row.iter().enumerate() {
                            if self.spot(j, x) == spot {
                                capture.push((j, i))
                            }
                        }
                    }
                }
                moves.push(Move {
                    pawn,
                    boost,
                    end,
                    capture,
                    safe,
                });
            }
        }
        moves
    }
    fn pass(&mut self, r: &mut Round, p: usize) {
        self.tries = 0;
        self.sixes = 0;
        r.next(p)
    }
}

impl Play for Ludo {
    fn deal(_: &str, r: &mut Round, _: &[usize]) -> Self {
        Self {
            pawns: vec![[-1; 4]; r.n()],
            boosts: vec![2; r.n()],
            die: 0,
            rolls: 0,
            sixes: 0,
            tries: 0,
            legal: vec![],
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        if self.legal.is_empty() {
            check(m["action"] == "roll")?;
            self.die = 1 + random(6) as i32;
            self.rolls += 1;
            self.sixes = if self.die == 6 { self.sixes + 1 } else { 0 };
            self.legal = self.options(p);
            let mut note = format!("Seat {} rolled {}", p + 1, self.die);
            if self.sixes == 3 {
                note.push_str(" · Third six forfeits the roll");
                self.legal.clear();
                self.pass(r, p)
            } else if self.legal.is_empty() {
                if self.die != 6
                    && self.tries < 2
                    && self.pawns[p].iter().all(|d| matches!(d, -1 | 56))
                {
                    self.tries += 1;
                    note.push_str(&format!(" · Try again ({}/3)", self.tries + 1));
                } else {
                    note.push_str(" · No move");
                    if self.die != 6 {
                        self.pass(r, p)
                    }
                }
            }
            r.note = Some(note)
        } else {
            check(m["action"] == "move")?;
            let a = self
                .legal
                .iter()
                .find(|a| m["pawn"] == a.pawn && m["boost"] == a.boost)
                .ok_or(INVALID)?;
            self.tries = 0;
            self.pawns[p][a.pawn] = a.end;
            self.boosts[p] -= usize::from(a.boost);
            for &(j, i) in &a.capture {
                self.pawns[j][i] = -1
            }
            if self.pawns[p] == [56; 4] {
                r.win(p)
            }
            let bonus = self.die == 6 || !a.capture.is_empty() || a.end == 56;
            let event = if !a.capture.is_empty() {
                format!("Captured {}", a.capture.len())
            } else if a.end == 56 {
                "Home!".into()
            } else if a.end == 0 {
                "Launched".into()
            } else {
                format!("Pawn {}", a.pawn + 1)
            };
            r.note = Some(format!(
                "Seat {} {} · {event}{}",
                p + 1,
                if a.boost { "used turbo" } else { "moved" },
                if bonus && r.winner.is_none() {
                    " · Roll again"
                } else {
                    ""
                }
            ));
            self.legal.clear();
            if !bonus {
                self.pass(r, p)
            }
        }
        r.step += 1;
        Ok(())
    }
    fn view(&self, _: &str, r: &Round, _: usize) -> Value {
        json!({
            "n": r.n(),
            "pawns": self.pawns,
            "boosts": self.boosts,
            "die": self.die,
            "rollCount": self.rolls,
            "legalMoves": self.legal
        })
    }
    fn bot(&self, _: &str, _: &Round, _: usize) -> Option<Value> {
        Some(
            if let Some(a) = self.legal.iter().max_by_key(|a| {
                60 * a.capture.len() as i32
                    + match a.end {
                        56 => 90,
                        0 => 28,
                        d => d / 5,
                    }
                    + 11 * i32::from(a.safe)
                    - 4 * i32::from(a.boost)
            }) {
                json!({"action":"move","pawn":a.pawn,"boost":a.boost})
            } else {
                json!({"action":"roll"})
            },
        )
    }
}
