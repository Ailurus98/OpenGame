//! Native adaptations of the OpenGame and GameNest rules.
//! See rules/README.md for provenance and license information.
//! Host-only state. Each game constructs its public projection explicitly.
//! The transport and snapshot format stay independent of the rules implementation.
use super::*;
use rand::{seq::IteratorRandom, Rng};
mod board;
mod cards;
mod checkers;
mod fleet;
mod go;
mod ludo;
mod party;
mod puzzles;
mod race;
mod room;
mod snake;

const INVALID: &str = "That move isn't allowed. Check the rules or try another move.";
fn check(ok: bool) -> Result<()> {
    ok.then_some(()).ok_or(INVALID)
}

fn index(x: &Value, limit: usize) -> Result<usize> {
    x.as_u64()
        .and_then(|v| usize::try_from(v).ok())
        .filter(|&i| i < limit)
        .ok_or(INVALID)
}

fn random(limit: usize) -> usize {
    rand::thread_rng().gen_range(0..limit)
}

fn shuffle<T>(a: &mut [T]) {
    a.shuffle(&mut rand::thread_rng())
}

fn kind(m: &Value) -> &str {
    m["type"].as_str().unwrap_or("")
}

fn leader(scores: &[i64]) -> i64 {
    let high = scores.iter().max().unwrap();
    let mut top = scores.iter().enumerate().filter(|(_, v)| *v == high);
    let first = top.next().unwrap().0;
    if top.next().is_some() {
        -1
    } else {
        first as i64
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Round {
    pub turn: i64,
    pub winner: Option<i64>,
    pub deadline: u64,
    scores: Vec<i64>,
    step: usize,
    note: Option<String>,
}

impl Round {
    fn n(&self) -> usize {
        self.scores.len()
    }
    fn next(&mut self, p: usize) {
        self.turn = ((p + 1) % self.n()) as i64
    }
    fn win(&mut self, p: usize) {
        self.winner = Some(p as i64)
    }
    fn score(&mut self) {
        self.winner = Some(leader(&self.scores))
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Game {
    pub round: Round,
    rules: Rules,
}

// All fallible input checks must precede mutation. Never expose serialized
// host state as a player view, including after the last move.
trait Play {
    fn deal(id: &str, r: &mut Round, bots: &[usize]) -> Self
    where
        Self: Sized;
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()>;
    fn view(&self, id: &str, r: &Round, p: usize) -> Value;
    fn bot(&self, id: &str, r: &Round, p: usize) -> Option<Value>;
    fn tick(&mut self, _: &str, _: &mut Round) -> Result<()> {
        Err(INVALID)
    }
}
macro_rules! games {
    ($($name:ident($ty:ty) => $ids:pat),+ $(,)?) => {
        #[derive(Serialize, Deserialize)]
        enum Rules { $($name($ty)),+ }

        impl Rules {
            fn deal(id: &str, round: &mut Round, bots: &[usize]) -> Option<Self> {
                match id {
                    $($ids => Some(Self::$name(<$ty>::deal(id, round, bots))),)+
                    _ => None,
                }
            }
            fn get(&self) -> &dyn Play {
                match self { $(Self::$name(v) => v),+ }
            }
            fn get_mut(&mut self) -> &mut dyn Play {
                match self { $(Self::$name(v) => v),+ }
            }
        }
    }
}
games! {
    Checkers(checkers::Checkers) => "checkers",
    Go(go::Go) => "go9",
    Sudoku(puzzles::Sudoku) => "sudoku",
    Mines(puzzles::Mines) => "minesweeper",
    Board(board::Board) => "tictactoe" | "gomoku" | "connect4" | "reversi",
    Cards(cards::Cards) => "runs" | "prism" | "bluff" | "realm" | "oldmaid",
    Guess(cards::Guess) => "numberbomb" | "cipher" | "fuse",
    Party(party::Party) => "truth" | "quiz" | "drawguess" | "undercover",
    Race(race::Race) => "tray" | "merge" | "orbit",
    Room(room::Room) => "mafia" | "signal100" | "pulsegrid" | "lasttrain",
    Fleet(fleet::Fleet) => "fleet",
    Snake(snake::Arena) => "snakebattle",
    Ludo(ludo::Ludo) => "superludo",
}

impl Game {
    pub fn deal(id: &str, n: usize, bots: &[usize]) -> Option<Self> {
        let mut round = Round {
            turn: 0,
            winner: None,
            deadline: 0,
            scores: vec![0; n],
            step: 0,
            note: None,
        };
        let rules = Rules::deal(id, &mut round, bots)?;
        Some(Self { round, rules })
    }
    pub fn advance(&mut self, id: &str, op: &str, p: usize, m: &Value) -> Result<()> {
        let r = &mut self.round;
        if op == "tick" {
            return self.rules.get_mut().tick(id, r);
        }
        if r.turn >= 0 && r.turn != p as i64 && !matches!(id, "drawguess" | "go9") {
            return Err("Wait for your turn.");
        }
        self.rules.get_mut().play(id, r, p, m)
    }

    pub fn view(&self, id: &str, p: usize) -> Value {
        let r = &self.round;
        let mut v = self.rules.get().view(id, r, p);
        v["winner"] = json!(r.winner);
        v["step"] = json!(r.step);
        v["turn"] = json!(r.turn);
        v["currentPlayer"] = json!(r.turn);
        if let Some(note) = &r.note {
            v["note"] = json!(note)
        }
        v
    }
    pub fn bot(&self, id: &str, bots: &[usize]) -> Option<(usize, Action)> {
        let r = &self.round;
        bots.iter()
            .copied()
            .filter(|&p| p < r.n() && (r.turn < 0 || r.turn == p as i64 || id == "drawguess"))
            .find_map(|p| {
                let data = self.rules.get().bot(id, r, p)?;
                Some((p, Action::Move { data }))
            })
    }
}

#[cfg(test)]
mod tests;
