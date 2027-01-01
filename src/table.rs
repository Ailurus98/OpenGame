mod native;
use super::*;
use rquickjs::{Context, Function, Runtime};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

#[derive(Deserialize)]
struct Entry {
    id: String,
    min: usize,
    max: usize,
}
static CATALOG: LazyLock<Vec<Entry>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../catalog.json")).unwrap());
pub fn capacity(id: &str) -> usize {
    CATALOG.iter().find(|g| g.id == id).map_or(0, |g| g.max)
}
pub fn valid(id: &str) -> bool {
    CATALOG.iter().any(|g| g.id == id)
}

// A VM per Tokio worker. No JS objects, handles or user code cross the Rust boundary.
struct Worker {
    context: Context,
    deadline: Arc<Mutex<Instant>>,
}
impl Worker {
    fn new() -> Self {
        let runtime = Runtime::new().expect("QuickJS");
        runtime.set_memory_limit(64 * 1024 * 1024);
        runtime.set_max_stack_size(512 * 1024);
        let deadline = Arc::new(Mutex::new(
            Instant::now() + std::time::Duration::from_secs(5),
        ));
        let timeout = deadline.clone();
        runtime.set_interrupt_handler(Some(Box::new(move || {
            Instant::now() > *timeout.lock().unwrap()
        })));
        let context = Context::full(&runtime).unwrap();
        context
            .with(|ctx| ctx.eval::<(), _>(include_str!("../target/rules.js")))
            .expect("Invalid embedded rules");
        Self { context, deadline }
    }
    fn invoke(&self, input: &Value) -> Result<Value> {
        *self.deadline.lock().unwrap() = Instant::now() + std::time::Duration::from_secs(2);
        self.context.with(|ctx| {
            let f: Function = ctx
                .globals()
                .get("advance")
                .map_err(|_| "Rule module unavailable.")?;
            let output: String = f.call((input.to_string(),)).map_err(|_| {
                let _exception = ctx.catch();
                #[cfg(debug_assertions)]
                eprintln!("Rule error in {}: {:?}", input["id"], _exception);
                "This action was rejected by the game."
            })?;
            serde_json::from_str(&output).map_err(|_| "Invalid rule output.")
        })
    }
}
thread_local! {static VM:Worker=Worker::new();}
pub(super) fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

#[derive(Serialize, Deserialize)]
pub struct Table {
    id: String,
    n: usize,
    #[serde(default)]
    native: Option<Box<native::Game>>,
    data: Value,
    views: Vec<Value>,
    pub(super) turn: i64,
    pub done: bool,
    deadline: u64,
}
impl Table {
    pub fn bot(&self, mut bots: Vec<usize>) -> Option<(usize, Action)> {
        if self.done {
            return None;
        }
        use rand::seq::SliceRandom;
        bots.shuffle(&mut rand::thread_rng());
        if let Some(game) = &self.native {
            return game.bot(&self.id, &bots);
        }
        let q = json!({"op":"bot","id":self.id,"state":self.data,"views":self.views,"n":self.n,"turn":self.turn,"bots":bots});
        let r = VM.with(|vm| vm.invoke(&q)).ok()?;
        Some((
            r["p"].as_u64()? as usize,
            Action::Move {
                data: r["move"].clone(),
            },
        ))
    }
    #[cfg(test)]
    pub fn deal(id: String, n: usize) -> Result<Self> {
        Self::with_bots(id, n, vec![])
    }
    pub fn with_bots(id: String, n: usize, bots: Vec<usize>) -> Result<Self> {
        if !CATALOG
            .iter()
            .any(|g| g.id == id && (g.min..=g.max).contains(&n))
        {
            return Err("Check the player count for this game.");
        }
        let mut t = Self {
            native: native::Game::deal(&id, n, &bots).map(Box::new),
            id,
            n,
            data: Value::Null,
            views: vec![],
            turn: -1,
            done: false,
            deadline: 0,
        };
        t.advance("deal", 0, json!(bots))?;
        Ok(t)
    }
    fn advance(&mut self, op: &str, player: usize, m: Value) -> Result<()> {
        if self.done || player >= self.n {
            return Err("Round finished.");
        }
        let deadline = if let Some(game) = &mut self.native {
            if op != "deal" {
                game.advance(&self.id, op, player, &m)?;
            }
            self.turn = game.round.turn;
            self.done = game.round.winner.is_some();
            game.round.deadline
        } else {
            self.advance_js(op, player, m)?
        };
        self.deadline = if self.done {
            0
        } else if matches!(self.id.as_str(), "snakebattle" | "orbit") {
            match (self.id.as_str(), op) {
                (_, "move") => self.deadline,
                (_, "deal") => now() + 2500,
                ("orbit", _) => now() + 650,
                _ => now() + 180,
            }
        } else {
            deadline
        };
        Ok(())
    }
    fn advance_js(&mut self, op: &str, player: usize, m: Value) -> Result<u64> {
        let request = json!({"bots":if op=="deal"{Some(&m)}else{None},"id":self.id,"n":self.n,"player":player,"op":op,"move":m,"state":self.data});
        let mut out = VM.with(|vm| vm.invoke(&request))?;
        if let Some(error) = out["error"].as_str() {
            return Err(match error {
                "g_not_your_turn" | "turn" => "Wait for your turn.",
                "cards" => "Check your selection.",
                "miss" => "Try a different guess.",
                "played" => "You already submitted. Wait for the other players.",
                "g_game_over" => "Round finished.",
                _ => "That move isn't allowed. Check the rules or try another move.",
            });
        }
        let views = out["views"].take();
        let Value::Array(views) = views else {
            return Err("Invalid player view.");
        };
        if views.len() != self.n {
            return Err("Invalid seat count.");
        }
        self.data = out["state"].take();
        self.views = views;
        self.done = out["done"].as_bool().unwrap_or(false);
        self.turn = out["turn"].as_i64().unwrap_or(-1);
        Ok(out["deadline"].as_u64().unwrap_or(0))
    }
    fn projection(&self, p: usize) -> Value {
        match &self.native {
            Some(g) => g.view(&self.id, p),
            None => self.views[p].clone(),
        }
    }
    pub fn play(&mut self, player: usize, action: Action) -> Result<()> {
        if let Action::Move { data } = action {
            if !data.is_object() {
                return Err("Invalid move.");
            }
            self.advance("move", player, data)
        } else {
            Err("Unknown action.")
        }
    }
    pub fn tick(&mut self) -> bool {
        if self.deadline == 0 || now() < self.deadline {
            return false;
        }
        if self.advance("tick", 0, Value::Null).is_err() {
            self.deadline = 0;
            return false;
        }
        true
    }
    pub fn view(&self, player: usize) -> Value {
        if player >= self.n {
            return json!({"phase":"waiting","turn":self.turn,"complete":self.done});
        }
        let mut view = json!({"phase":if self.done{"finished"}else{"table"},"turn":self.turn});
        view["game"] = self.projection(player);
        view
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn classic_table() {
        let mut t = Table::deal("tictactoe".into(), 2).unwrap();
        assert!(t.advance("move", 1, json!({"cell":1})).is_err());
        for (k, i) in [0, 3, 1, 4, 2].into_iter().enumerate() {
            t.advance("move", k % 2, json!({"cell":i})).unwrap();
        }
        assert!(t.done);
        assert_eq!(t.view(0)["game"]["winner"], 0);
    }
}
#[test]
fn library_boundaries() {
    for g in CATALOG.iter().skip(2) {
        for n in [g.min, g.max] {
            let t =
                Table::deal(g.id.clone(), n).unwrap_or_else(|e| panic!("{} {}: {}", g.id, n, e));
            let views: Vec<_> = (0..n).map(|p| t.projection(p)).collect();
            assert!(views
                .iter()
                .all(|v| v.get("deck").is_none() && v.get("solution").is_none()));
            let saved = serde_json::to_string(&t).unwrap();
            let resumed: Table = serde_json::from_str(&saved).unwrap();
            assert_eq!(resumed.id, g.id);
        }
        assert!(Table::deal(g.id.clone(), g.min - 1).is_err());
        assert!(Table::deal(g.id.clone(), g.max + 1).is_err());
    }
}
#[cfg(test)]
mod rounds {
    use super::*;
    fn act(t: &mut Table, i: usize, m: Value) {
        t.advance("move", i, m)
            .unwrap_or_else(|e| panic!("{} seat {}: {}", t.id, i, e))
    }
    #[test]
    fn board_endings() {
        let mut t = Table::deal("chess".into(), 2).unwrap();
        for (i, (x, y)) in [(53, 45), (12, 28), (54, 38), (3, 39)]
            .into_iter()
            .enumerate()
        {
            act(
                &mut t,
                i % 2,
                json!({"from":{"row":x/8,"col":x%8},"to":{"row":y/8,"col":y%8}}),
            )
        }
        assert!(t.done);
        assert_eq!(t.projection(1)["winner"], 1);
        let mut t = Table::deal("connect4".into(), 2).unwrap();
        for i in 0..7 {
            act(&mut t, i % 2, json!({"col":i%2}))
        }
        assert!(t.done);
        let mut t = Table::deal("gomoku".into(), 2).unwrap();
        for i in 0..9 {
            act(&mut t, i % 2, json!({"row":i%2+2,"col":i/2+3}))
        }
        assert!(t.done);
        let mut t = Table::deal("go9".into(), 2).unwrap();
        for i in 0..2 {
            act(&mut t, i, json!({"pass":true}))
        }
        for i in 0..2 {
            act(&mut t, i, json!({"type":"accept"}))
        }
        assert!(t.done);
    }
    #[test]
    fn timed_moves() {
        assert!(!valid("pool") && !valid("snooker"));
        for id in ["snakebattle", "orbit"] {
            let mut t = Table::deal(id.into(), 2).unwrap();
            for _ in 0..200 {
                t.advance("tick", 0, Value::Null).unwrap();
                if t.done {
                    break;
                }
            }
            assert!(t.done)
        }
    }
    #[test]
    fn cards_and_parties_finish() {
        for (id, n) in [
            ("fuse", 2),
            ("fleet", 2),
            ("quiz", 3),
            ("truth", 3),
            ("drawguess", 3),
            ("undercover", 3),
            ("numberbomb", 2),
            ("liarsdice", 2),
            ("blackjack", 2),
            ("texas", 2),
            ("oldmaid", 2),
            ("realm", 2),
            ("bluff", 2),
            ("cipher", 2),
            ("tray", 1),
        ] {
            let mut t = Table::deal(id.into(), n).unwrap();
            for k in 0..400 {
                if t.done {
                    break;
                }
                let p = if t.turn < 0 { k % n } else { t.turn as usize };
                let v = &t.projection(p);
                let other = (p + 1) % n;
                let m = match id {
                    "fuse" => json!({"add":2}),
                    "fleet" if k < 2 => json!({"type":"ready"}),
                    "fleet" => json!({"type":"fire","cell":(k-2)/2}),
                    "city" => json!({"type":if k%2==0{"roll"}else{"pass"}}),
                    "truth" => json!({"type":"pass"}),
                    "quiz" => json!({"option":0}),
                    "drawguess" => json!({"type":"skip"}),
                    "undercover" => match v["phase"].as_str().unwrap() {
                        "secret" => json!({"type":"ready"}),
                        "clue" => json!({"type":"clue"}),
                        _ => json!({"type":"vote","target":other}),
                    },
                    "liarsdice" => {
                        if v["phase"] == "reveal" {
                            t.advance("tick", 0, Value::Null).unwrap();
                            continue;
                        } else if v["currentBid"].is_null() {
                            json!({"type":"bid","face":2,"qty":1})
                        } else {
                            json!({"type":"challenge"})
                        }
                    }
                    "numberbomb" => {
                        json!({"guess":(v["low"].as_u64().unwrap()+v["high"].as_u64().unwrap())/2})
                    }
                    "blackjack" => {
                        t.advance("tick", 0, Value::Null).unwrap();
                        continue;
                    }
                    "texas" => json!({"action":"fold"}),
                    "oldmaid" => {
                        json!({"cardIndex":k%v["handSizes"][other].as_u64().unwrap() as usize})
                    }
                    "realm" => json!({"card":0,"target":other}),
                    "bluff" => {
                        if v["claim"].is_number() {
                            json!({"type":"accept"})
                        } else {
                            json!({"card":0})
                        }
                    }
                    "cipher" => {
                        let j = v["open"][other]
                            .as_array()
                            .unwrap()
                            .iter()
                            .position(|v| v == false)
                            .unwrap();
                        json!({"target":other,"slot":j,"guess":t.projection(other)["rows"][other][j]})
                    }
                    "tray" => json!({"stack":k/6}),
                    _ => unreachable!(),
                };
                act(&mut t, p, m);
            }
            assert!(t.done, "{id} did not finish");
        }
    }
}
