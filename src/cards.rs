use super::{Action, Result};
use rand::seq::SliceRandom;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const SKIP: u8 = 10;
const REVERSE: u8 = 11;
const TWO: u8 = 12;
const WILD: u8 = 13;
const STORM: u8 = 14;
const ECLIPSE: u8 = 15;
const AGAIN: u8 = 16;
const FOUR: u8 = 17;
const SIX: u8 = 18;
const SHIELD: u8 = 19;
const SWEEP: u8 = 20;
const LIMIT: usize = 18;

#[derive(Serialize, Deserialize, Clone, Copy, Default, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub(super) enum Mode {
    #[default]
    Classic,
    Eclipse,
    Overdrive,
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
struct Face {
    suit: u8,
    rank: u8,
}
impl Face {
    fn power(self) -> usize {
        match self.rank {
            TWO => 2,
            STORM => 3,
            FOUR => 4,
            SIX => 6,
            _ => 0,
        }
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
struct Card {
    #[serde(flatten)]
    face: Face,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    back: Option<Face>,
}
impl Card {
    fn side(self, night: bool) -> Face {
        if night {
            self.back.unwrap_or(self.face)
        } else {
            self.face
        }
    }
}
#[derive(Serialize, Deserialize)]
pub struct Cards {
    draw: Vec<Card>,
    discard: Vec<Card>,
    hands: Vec<Vec<Card>>,
    turn: usize,
    reverse: bool,
    winner: Option<usize>,
    passes: usize,
    last: Option<(usize, String)>,
    #[serde(default)]
    mode: Mode,
    #[serde(default)]
    night: bool,
    #[serde(default)]
    color: Option<u8>,
    #[serde(default)]
    pending: usize,
    #[serde(default)]
    drawn: bool,
    #[serde(default)]
    vulnerable: Option<usize>,
    #[serde(default)]
    out: Vec<usize>,
    #[serde(default)]
    history: Vec<(usize, String)>,
}
fn pack(mode: Mode, night: bool) -> Vec<Face> {
    let mut faces = vec![];
    for suit in 0..4 {
        let extras: &[u8] = match mode {
            Mode::Classic => &[SKIP, REVERSE, TWO, WILD, STORM],
            Mode::Eclipse if night => &[ECLIPSE, ECLIPSE, AGAIN, FOUR, REVERSE, WILD],
            Mode::Eclipse => &[ECLIPSE, ECLIPSE, SKIP, TWO, REVERSE, WILD],
            Mode::Overdrive => &[SKIP, REVERSE, TWO, TWO, FOUR, SIX, SHIELD, SWEEP, WILD],
        };
        for _ in 0..2 {
            for rank in (0..10).chain(extras.iter().copied()) {
                faces.push(Face {
                    suit: if matches!(rank, WILD | STORM | SIX) {
                        4
                    } else {
                        suit
                    },
                    rank,
                })
            }
        }
    }
    faces.shuffle(&mut rand::thread_rng());
    faces
}
impl Cards {
    pub(super) fn deal(n: usize, mode: Mode) -> Self {
        let mut draw = vec![];
        for _ in 0..if n > 7 { 2 } else { 1 } {
            let mut backs = if mode == Mode::Eclipse {
                pack(mode, true)
            } else {
                vec![]
            };
            for face in pack(mode, false) {
                draw.push(Card {
                    face,
                    back: backs.pop(),
                })
            }
        }
        draw.shuffle(&mut rand::thread_rng());
        let first = draw.swap_remove(draw.iter().position(|c| c.face.rank < 10).unwrap());
        let hands = (0..n).map(|_| draw.split_off(draw.len() - 7)).collect();
        Self {
            draw,
            discard: vec![first],
            hands,
            turn: 0,
            reverse: false,
            winner: None,
            passes: 0,
            last: None,
            mode,
            night: false,
            color: None,
            pending: 0,
            drawn: false,
            vulnerable: None,
            out: vec![],
            history: vec![],
        }
    }
    fn top(&self) -> Face {
        self.discard.last().unwrap().side(self.night)
    }
    fn active(&self) -> usize {
        self.hands.len() - self.out.len()
    }
    fn next(&self) -> usize {
        let n = self.hands.len();
        let mut i = self.turn;
        loop {
            i = (i + if self.reverse { n - 1 } else { 1 }) % n;
            if !self.out.contains(&i) {
                return i;
            }
        }
    }
    fn legal(&self, i: usize, j: usize) -> bool {
        let Some(c) = self.hands[i].get(j) else {
            return false;
        };
        if i != self.turn || self.finished() || (self.drawn && j + 1 != self.hands[i].len()) {
            return false;
        }
        let f = c.side(self.night);
        if self.pending > 0 {
            return f.rank == SHIELD || f.power() >= self.top().power();
        }
        f.suit == 4 || f.suit == self.color.unwrap_or(self.top().suit) || f.rank == self.top().rank
    }
    fn take(&mut self, i: usize, count: usize) -> usize {
        for n in 0..count {
            if self.draw.is_empty() {
                let top = self.discard.pop().unwrap();
                self.draw = std::mem::replace(&mut self.discard, vec![top]);
                self.draw.shuffle(&mut rand::thread_rng());
            }
            let Some(c) = self.draw.pop() else { return n };
            self.hands[i].push(c);
            if self.mode == Mode::Overdrive && self.hands[i].len() >= LIMIT {
                self.out.push(i);
                self.draw.append(&mut self.hands[i]);
                self.draw.shuffle(&mut rand::thread_rng());
                if self.active() == 1 {
                    self.winner = Some(self.next())
                }
                return n + 1;
            }
        }
        count
    }
    fn log(&mut self, i: usize, msg: String) {
        self.last = Some((i, msg.clone()));
        self.history.insert(0, (i, msg));
        self.history.truncate(6);
    }
    pub fn current(&self) -> usize {
        self.turn
    }
    pub fn finished(&self) -> bool {
        self.winner.is_some()
    }
    pub fn bot_action(&self) -> Action {
        if self.vulnerable.is_some_and(|i| i != self.turn) {
            return Action::Catch;
        }
        let hand = &self.hands[self.turn];
        let freq = |color: u8| {
            hand.iter()
                .filter(|c| c.side(self.night).suit == color)
                .count()
        };
        let best = hand
            .iter()
            .enumerate()
            .filter(|(j, _)| self.legal(self.turn, *j))
            .max_by_key(|(_, c)| {
                let f = c.side(self.night);
                match f.rank {
                    SHIELD if self.pending > 0 => 100,
                    SWEEP if freq(f.suit) > 1 => 90,
                    SKIP | AGAIN => 25,
                    _ if f.power() > 0 => 30 + f.power(),
                    WILD => 0,
                    _ => freq(f.suit) + 1,
                }
            });
        if let Some((card, _)) = best {
            Action::Play {
                card,
                color: (0..4).max_by_key(|&s| freq(s)),
                call: true,
            }
        } else if self.drawn {
            Action::Pass
        } else {
            Action::Draw
        }
    }
    pub fn play(&mut self, i: usize, a: Action) -> Result<()> {
        if self.finished() || self.out.contains(&i) {
            return Err("This hand is over.");
        }
        if matches!(a, Action::Catch) {
            let Some(j) = self.vulnerable.filter(|&j| j != i) else {
                return Err("No missed call. The window closes on the next move.");
            };
            self.vulnerable = None;
            let count = self.take(j, 2);
            self.log(j, format!("missed the call and drew {count}"));
            return Ok(());
        }
        if i != self.turn {
            return Err("Wait for your turn.");
        }
        match a {
            Action::Pass if self.drawn => {
                self.drawn = false;
                self.turn = self.next();
                self.log(i, "kept the draw".into())
            }
            Action::Draw if !self.drawn => {
                self.vulnerable = None;
                let owed = std::mem::take(&mut self.pending);
                let mut count = self.take(i, owed.max(1));
                if owed == 0 && self.mode == Mode::Overdrive {
                    while count > 0
                        && !self.out.contains(&i)
                        && !self.legal(i, self.hands[i].len() - 1)
                    {
                        if self.take(i, 1) == 0 {
                            break;
                        }
                        count += 1
                    }
                }
                self.passes = if count == 0 { self.passes + 1 } else { 0 };
                if self.passes >= self.active() {
                    self.winner = (0..self.hands.len())
                        .filter(|j| !self.out.contains(j))
                        .min_by_key(|&j| self.hands[j].len())
                }
                self.drawn = owed == 0
                    && count > 0
                    && !self.out.contains(&i)
                    && self.legal(i, self.hands[i].len() - 1);
                if !self.drawn {
                    self.turn = self.next()
                }
                self.log(
                    i,
                    if self.out.contains(&i) {
                        "hit 18 and is out".into()
                    } else {
                        format!("drew {count}")
                    },
                )
            }
            Action::Play { card, color, call } if self.legal(i, card) => {
                let f = self.hands[i][card].side(self.night);
                let flip = f.rank == ECLIPSE;
                let next_face = self.hands[i][card].side(self.night ^ flip);
                self.color = if next_face.suit == 4 {
                    Some(color.filter(|&s| s < 4).ok_or("Choose a color.")?)
                } else {
                    None
                };
                self.vulnerable = None;
                self.passes = 0;
                self.drawn = false;
                let played = self.hands[i].remove(card);
                if f.rank == SWEEP {
                    for j in (0..self.hands[i].len()).rev() {
                        if self.hands[i][j].face.suit == f.suit {
                            self.discard.push(self.hands[i].remove(j))
                        }
                    }
                }
                self.discard.push(played);
                if flip {
                    self.night = !self.night
                }
                let mut msg = match f.rank {
                    SKIP => "skipped a seat".into(),
                    REVERSE => "reversed play".into(),
                    WILD => "changed color".into(),
                    ECLIPSE => if self.night {
                        "turned the table to night"
                    } else {
                        "brought back daylight"
                    }
                    .into(),
                    AGAIN => "took an extra turn".into(),
                    SHIELD => "played a shield".into(),
                    SWEEP => "swept a color".into(),
                    _ if f.power() > 0 => format!("played +{}", f.power()),
                    _ => format!("played {}", f.rank),
                };
                if self.hands[i].is_empty() {
                    self.winner = Some(i);
                    self.log(i, "cleared their hand".into());
                    return Ok(());
                }
                if self.hands[i].len() == 1 {
                    if call {
                        msg.push_str(" · Last!")
                    } else {
                        self.vulnerable = Some(i)
                    }
                }
                if f.rank == REVERSE {
                    self.reverse = !self.reverse
                }
                if f.rank != AGAIN {
                    self.turn = self.next()
                }
                if f.rank == SKIP || (f.rank == REVERSE && self.active() == 2) {
                    self.turn = self.next()
                }
                if f.rank == SHIELD {
                    self.pending = 0
                }
                if f.power() > 0 {
                    if self.mode == Mode::Overdrive {
                        self.pending += f.power()
                    } else {
                        self.take(self.turn, f.power());
                        self.turn = self.next()
                    }
                }
                self.log(i, msg)
            }
            _ => return Err("Choose a highlighted card or use the draw pile."),
        }
        Ok(())
    }
    pub fn view(&self, i: usize) -> Value {
        let hand = &self.hands[i];
        let legal = (0..hand.len())
            .map(|j| self.legal(i, j))
            .collect::<Vec<_>>();
        json!({"phase":if self.finished(){"result"}else{"cards"},"top":self.top(),"hand":hand.iter().map(|c|c.side(self.night)).collect::<Vec<_>>(),
 "backs":hand.iter().filter_map(|c|c.back.map(|_|c.side(!self.night))).collect::<Vec<_>>(),
 "legal":legal,"turn":self.turn,"counts":self.hands.iter().map(Vec::len).collect::<Vec<_>>(),
 "reverse":self.reverse,"winner":self.winner,"last":self.last,"history":self.history,"out":self.out,"night":self.night,"color":self.color.unwrap_or(self.top().suit),"pending":self.pending,"drawn":self.drawn,"vulnerable":self.vulnerable,"stock":self.draw.len()})
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn card(suit: u8, rank: u8) -> Card {
        Card {
            face: Face { suit, rank },
            back: None,
        }
    }
    fn fixture(mode: Mode) -> Cards {
        let mut c = Cards::deal(3, mode);
        c.discard = vec![card(0, 1)];
        c.hands[0] = vec![card(0, 2), card(1, 3)];
        c
    }
    fn play(c: &mut Cards, j: usize) {
        c.play(
            c.turn,
            Action::Play {
                card: j,
                color: Some(2),
                call: false,
            },
        )
        .unwrap()
    }
    #[test]
    fn wild_draw_and_call() {
        let mut c = fixture(Mode::Classic);
        c.draw.push(card(4, WILD));
        c.play(0, Action::Draw).unwrap();
        assert!(c.drawn && !c.legal(0, 0) && c.legal(0, 2));
        assert!(c
            .play(
                0,
                Action::Play {
                    card: 2,
                    color: Some(4),
                    call: false
                }
            )
            .is_err());
        assert_eq!(c.hands[0].len(), 3);
        play(&mut c, 2);
        assert_eq!(c.color, Some(2));
        let mut c = fixture(Mode::Classic);
        play(&mut c, 0);
        assert!(c.play(0, Action::Catch).is_err());
        assert!(matches!(c.bot_action(), Action::Catch));
        c.play(2, Action::Catch).unwrap();
        assert_eq!(c.hands[0].len(), 3);
        assert!(c.play(1, Action::Catch).is_err());
    }
    #[test]
    fn eclipse_keeps_both_faces_private() {
        let mut c = fixture(Mode::Eclipse);
        c.hands[0][0] = Card {
            face: Face {
                suit: 0,
                rank: ECLIPSE,
            },
            back: Some(Face {
                suit: 2,
                rank: FOUR,
            }),
        };
        let expected = c.view(1)["backs"].clone();
        play(&mut c, 0);
        assert!(c.night);
        assert_eq!(c.turn, 1);
        assert_eq!(c.view(1)["hand"], expected);
        assert_eq!(c.top().rank, FOUR);
        assert!(c.view(1).get("hands").is_none());
        let restored: Cards = serde_json::from_str(&serde_json::to_string(&c).unwrap()).unwrap();
        assert_eq!(restored.view(1), c.view(1));
    }
    #[test]
    fn stack_shield_and_elimination() {
        let mut c = fixture(Mode::Overdrive);
        c.hands[0][0] = card(0, TWO);
        c.hands[1] = vec![card(1, FOUR), card(1, 9)];
        c.hands[2] = vec![card(2, TWO), card(2, SHIELD)];
        play(&mut c, 0);
        play(&mut c, 0);
        assert_eq!(c.pending, 6);
        assert!(!c.legal(2, 0));
        assert!(c.legal(2, 1));
        play(&mut c, 1);
        assert_eq!(c.pending, 0);
        c.hands[0] = vec![card(4, SIX), card(2, 5)];
        c.hands[1] = vec![card(0, 1); 12];
        play(&mut c, 0);
        c.play(1, Action::Draw).unwrap();
        assert_eq!(c.out, vec![1]);
        assert_eq!(c.turn, 2);
        assert!(c.play(1, Action::Catch).is_err());
    }
    #[test]
    fn all_modes_finish_with_bots() {
        for mode in [Mode::Classic, Mode::Eclipse, Mode::Overdrive] {
            for n in [2, 4, 8, 12] {
                for _ in 0..10 {
                    let mut c = Cards::deal(n, mode);
                    let total = c.draw.len() + 7 * n + 1;
                    for _ in 0..5000 {
                        if c.finished() {
                            break;
                        }
                        let action = c.bot_action();
                        c.play(c.turn, action).unwrap();
                        assert_eq!(
                            total,
                            c.draw.len()
                                + c.discard.len()
                                + c.hands.iter().map(Vec::len).sum::<usize>()
                        );
                    }
                    assert!(c.finished(), "{mode:?} {n}");
                }
            }
        }
    }
}
