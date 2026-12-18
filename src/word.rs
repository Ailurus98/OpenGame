use super::{Action, Result};
use rand::{seq::IteratorRandom, Rng};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Serialize, Deserialize, PartialEq)]
enum Phase {
    Secret,
    Clues,
    Vote,
    Result,
}

#[derive(Serialize, Deserialize)]
pub struct Word {
    secret: String,
    #[serde(default)]
    clues: Vec<(usize, String)>,
    spy: usize,
    phase: Phase,
    turn: usize,
    ready: Vec<bool>,
    votes: Vec<Option<usize>>,
    totals: Vec<usize>,
    caught: bool,
}

impl Word {
    pub fn deal(n: usize) -> Self {
        let mut rng = rand::thread_rng();
        Self {
            clues: vec![],
            secret: include_str!("words.txt")
                .lines()
                .choose(&mut rng)
                .unwrap()
                .into(),
            spy: rng.gen_range(0..n),
            phase: Phase::Secret,
            turn: 0,
            ready: vec![false; n],
            votes: vec![None; n],
            totals: vec![0; n],
            caught: false,
        }
    }
    pub fn hint(&mut self, i: usize) {
        let clues = include_str!("hints.txt")
            .lines()
            .nth(
                include_str!("words.txt")
                    .lines()
                    .position(|w| w == self.secret)
                    .unwrap_or(0),
            )
            .unwrap_or("everyday");
        let hint = if i == self.spy {
            ["familiar", "unusual", "memorable"][rand::thread_rng().gen_range(0..3)]
        } else {
            clues.split(',').nth(i % 3).unwrap_or("familiar")
        };
        self.clues.push((i, hint.into()));
    }
    pub fn finished(&self) -> bool {
        self.phase == Phase::Result
    }
    pub fn play(&mut self, i: usize, action: Action) -> Result<()> {
        match action {
            Action::Ready if self.phase == Phase::Secret && !self.ready[i] => {
                self.ready[i] = true;
                if self.ready.iter().all(|r| *r) {
                    self.phase = Phase::Clues;
                }
            }
            Action::Clue if self.phase == Phase::Clues && self.turn == i => {
                self.turn += 1;
                if self.turn == self.ready.len() {
                    self.phase = Phase::Vote;
                }
            }
            Action::Vote { target }
                if self.phase == Phase::Vote
                    && target != i
                    && target < self.votes.len()
                    && self.votes[i].is_none() =>
            {
                self.votes[i] = Some(target);
                self.totals[target] += 1;
                if self.votes.iter().all(Option::is_some) {
                    self.caught = self
                        .totals
                        .iter()
                        .enumerate()
                        .all(|(j, t)| j == self.spy || *t < self.totals[self.spy]);
                    self.phase = Phase::Result;
                }
            }
            _ => return Err("That action isn't available now."),
        }
        Ok(())
    }
    pub fn view(&self, i: usize) -> Value {
        match self.phase {
            Phase::Secret => {
                json!({"phase":"secret","ready":self.ready,"word":(i!=self.spy).then_some(&self.secret)})
            }
            Phase::Clues => json!({"phase":"clues","turn":self.turn,"hints":self.clues}),
            Phase::Vote => {
                json!({"phase":"vote","hints":self.clues,"voted":self.votes.iter().map(Option::is_some).collect::<Vec<_>>()})
            }
            Phase::Result => {
                json!({"phase":"result","word":self.secret,"spy":self.spy,"caught":self.caught,"totals":self.totals})
            }
        }
    }
}
