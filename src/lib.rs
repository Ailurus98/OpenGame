mod cards;
mod server;
mod table;
mod word;
use cards::Cards;
use rand::seq::SliceRandom;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
pub use server::launch;
use uuid::Uuid;
use word::Word;

type Result<T> = std::result::Result<T, &'static str>;
const LIMIT: usize = 12;

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
enum Action {
    Rename {
        name: String,
    },
    Select {
        game: Game,
    },
    Kick {
        target: usize,
    },
    Start,
    Lobby,
    Ready,
    Clue,
    Vote {
        target: usize,
    },
    Draw,
    Play {
        card: usize,
        #[serde(default)]
        color: Option<u8>,
        #[serde(default)]
        call: bool,
    },
    Pass,
    Catch,
    Mode {
        mode: cards::Mode,
    },
    Bot,
    Move {
        data: Value,
    },
}

#[derive(Serialize, Deserialize, Clone, PartialEq)]
#[serde(from = "String", into = "String")]
enum Game {
    Word,
    Flip,
    Extra(String),
}
impl From<String> for Game {
    fn from(value: String) -> Self {
        match value.as_str() {
            "word" => Self::Word,
            "flip" => Self::Flip,
            _ => Self::Extra(value),
        }
    }
}
impl From<Game> for String {
    fn from(g: Game) -> Self {
        match g {
            Game::Word => "word".into(),
            Game::Flip => "flip".into(),
            Game::Extra(id) => id,
        }
    }
}

#[derive(Serialize, Deserialize)]
struct Seat {
    name: String,
    token: String,
    bot: bool,
    avatar: usize,
    #[serde(skip)]
    connection: Option<u64>,
}
impl Seat {
    fn new(name: String, avatar: usize, bot: bool) -> Self {
        Self {
            name,
            token: Uuid::new_v4().simple().to_string(),
            bot,
            avatar,
            connection: None,
        }
    }
    fn online(&self) -> bool {
        self.bot || self.connection.is_some()
    }
}

#[derive(Serialize, Deserialize)]
enum Round {
    Lobby,
    Word(Word),
    Flip(Cards),
    Table(table::Table),
}

// Trusted host snapshot. Never serialize this object to a socket.
#[derive(Serialize, Deserialize)]
pub struct Snapshot {
    version: u16,
    seq: u64,
    code: String,
    seats: Vec<Seat>,
    game: Game,
    round: Round,
    #[serde(default)]
    card_mode: cards::Mode,
    next_avatar: usize,
    #[serde(default)]
    match_number: u64,
    #[serde(default)]
    started: u64,
    #[serde(default)]
    ended: u64,
}
impl Snapshot {
    fn new() -> Self {
        let alphabet = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let mut rng = rand::thread_rng();
        Self {
            version: 2,
            seq: 0,
            code: (0..5)
                .map(|_| *alphabet.choose(&mut rng).unwrap() as char)
                .collect(),
            seats: vec![Seat::new("Player 1".into(), 0, false)],
            game: Game::Word,
            round: Round::Lobby,
            card_mode: cards::Mode::Classic,
            next_avatar: 1,
            match_number: 0,
            started: 0,
            ended: 0,
        }
    }
    fn seat(&self, token: &str) -> Option<usize> {
        self.seats.iter().position(|s| s.token == token && !s.bot)
    }
    fn join_game(&mut self, code: &str) -> Result<String> {
        let max = match &self.game {
            Game::Extra(id) => table::capacity(id),
            _ => LIMIT,
        };
        if self.seats.len() >= max {
            return Err("This game is full.");
        }
        let name = (1..=LIMIT)
            .map(|i| format!("Guest {i}"))
            .find(|name| self.check_name(name, None).is_ok())
            .ok_or("This game is full.")?;
        self.join(code, name)
    }
    fn join(&mut self, code: &str, name: String) -> Result<String> {
        if code != self.code {
            return Err("Check your room code.");
        }
        if !matches!(self.round, Round::Lobby) {
            return Err("Game in progress. Join when the host returns to the lobby.");
        }
        let name = self.check_name(&name, None)?;
        self.add(name, false)
    }
    fn check_name(&self, name: &str, except: Option<usize>) -> Result<String> {
        let name = name.trim();
        if name.is_empty() || name.chars().count() > 18 || name.chars().any(char::is_control) {
            return Err("Use a name between 1 and 18 characters.");
        }
        if self
            .seats
            .iter()
            .enumerate()
            .any(|(i, s)| Some(i) != except && s.name.to_lowercase() == name.to_lowercase())
        {
            return Err("That name is taken.");
        }
        Ok(name.into())
    }
    fn add(&mut self, name: String, bot: bool) -> Result<String> {
        if self.seats.len() >= LIMIT {
            return Err("The room is full.");
        }
        let seat = Seat::new(name, self.next_avatar, bot);
        self.next_avatar += 1;
        let token = seat.token.clone();
        self.seats.push(seat);
        Ok(token)
    }
    fn finished(&self) -> bool {
        match &self.round {
            Round::Lobby => true,
            Round::Word(w) => w.finished(),
            Round::Flip(c) => c.finished(),
            Round::Table(t) => t.done,
        }
    }
    fn act(&mut self, i: usize, a: Action) -> Result<()> {
        let lobby = matches!(self.round, Round::Lobby);
        match a {
            Action::Mode { mode } if i == 0 && lobby && self.game == Game::Flip => {
                self.card_mode = mode
            }
            Action::Rename { name } if lobby => {
                self.seats[i].name = self.check_name(&name, Some(i))?
            }
            Action::Lobby if i == 0 => self.round = Round::Lobby,
            Action::Select { game } if i == 0 && lobby => {
                if let Game::Extra(id) = &game {
                    if !table::valid(id) {
                        return Err("Unknown game.");
                    }
                }
                if game != self.game {
                    self.seats.retain(|s| !s.bot)
                }
                self.game = game;
            }
            Action::Kick { target }
                if i == 0 && lobby && target > 0 && target < self.seats.len() =>
            {
                self.seats.remove(target);
            }
            Action::Bot
                if i == 0
                    && lobby
                    && !matches!(&self.game, Game::Extra(id) if id=="mafia")
                    && self.seats.len()
                        < match &self.game {
                            Game::Extra(id) => table::capacity(id),
                            _ => LIMIT,
                        } =>
            {
                let name = (1..)
                    .map(|n| {
                        if n == 1 {
                            "Pip".to_string()
                        } else {
                            format!("Pip {n}")
                        }
                    })
                    .find(|n| self.check_name(n, None).is_ok())
                    .unwrap();
                self.add(name, true)?;
            }
            Action::Start if i == 0 && self.finished() => {
                let n = match &self.game {
                    Game::Extra(id) => self.seats.len().min(table::capacity(id)),
                    _ => self.seats.len(),
                };
                if self.seats[..n].iter().any(|s| !s.online()) {
                    return Err("Wait for disconnected players or remove them in the lobby.");
                }

                self.round = match self.game.clone() {
                    Game::Extra(id) => Round::Table(table::Table::with_bots(
                        id,
                        n,
                        (0..n).filter(|i| self.seats[*i].bot).collect(),
                    )?),
                    Game::Word if (4..=12).contains(&n) => Round::Word(Word::deal(n)),
                    Game::Flip if (2..=12).contains(&n) => {
                        Round::Flip(Cards::deal(n, self.card_mode))
                    }
                    _ => return Err("Invite more players to start."),
                };
                self.match_number += 1;
                self.started = table::now();
                self.ended = 0;
            }
            _ => match &mut self.round {
                Round::Lobby => return Err("Only the host can do that."),
                Round::Word(w) => {
                    let hint = self.seats[i].bot && matches!(a, Action::Clue);
                    w.play(i, a)?;
                    if hint {
                        w.hint(i)
                    }
                }
                Round::Flip(c) => c.play(i, a)?,
                Round::Table(t) => t.play(i, a)?,
            },
        }
        if self.ended == 0 && self.finished() {
            self.ended = table::now()
        }
        self.seq += 1;
        Ok(())
    }
    fn bot_turn(&self) -> Option<(usize, Action)> {
        let bots: Vec<_> = self
            .seats
            .iter()
            .enumerate()
            .filter_map(|(i, s)| s.bot.then_some(i))
            .collect();
        if bots.is_empty() {
            return None;
        }
        if let Round::Table(t) = &self.round {
            return t.bot(bots);
        }
        if let Round::Word(w) = &self.round {
            for i in bots {
                let v = w.view(i);
                match v["phase"].as_str()? {
                    "secret" if v["ready"][i] == false => return Some((i, Action::Ready)),
                    "clues" if v["turn"] == i => return Some((i, Action::Clue)),
                    "vote" if v["voted"][i] == false => {
                        return Some((
                            i,
                            Action::Vote {
                                target: (i + 1 + rand::random::<usize>() % (self.seats.len() - 1))
                                    % self.seats.len(),
                            },
                        ))
                    }
                    _ => (),
                }
            }
        }
        if let Round::Flip(c) = &self.round {
            let i = c.current();
            if !c.finished() && self.seats[i].bot {
                return Some((i, c.bot_action()));
            }
        }
        None
    }
    fn view(&self, i: usize) -> Value {
        let seats = self
            .seats
            .iter()
            .map(|s| json!({"name":s.name,"avatar":s.avatar,"online":s.online(),"bot":s.bot}))
            .collect::<Vec<_>>();
        let round = match &self.round {
            Round::Lobby => json!({"phase":"lobby"}),
            Round::Word(w) => w.view(i),
            Round::Flip(c) => c.view(i),
            Round::Table(t) => t.view(i),
        };
        let elapsed = if self.started == 0 {
            0
        } else {
            (if self.ended == 0 {
                table::now()
            } else {
                self.ended
            })
            .saturating_sub(self.started)
        };
        let mut view = json!({
            "now": table::now(), "mode": self.card_mode, "version": self.version,
            "elapsed": elapsed, "match": self.match_number, "seq": self.seq,
            "code": self.code, "you": i, "game": self.game
        });
        view["seats"] = Value::Array(seats);
        view["round"] = round;
        view
    }
}

#[cfg(test)]
mod tests;
