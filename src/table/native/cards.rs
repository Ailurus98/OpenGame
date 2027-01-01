use super::*;
#[derive(Serialize, Deserialize, Clone, Copy)]
struct Tile {
    id: usize,
    rank: usize,
    suit: usize,
}

fn tile(id: usize) -> Tile {
    Tile {
        id,
        rank: id % 9,
        suit: id / 9 % 4,
    }
}

fn deck() -> Vec<Tile> {
    let mut a: Vec<_> = (0..72).map(tile).collect();
    shuffle(&mut a);
    a
}

fn fits(a: &[Tile]) -> bool {
    if a.len() < 3 {
        return false;
    }
    if a.iter().all(|x| x.rank == a[0].rank) {
        return a
            .iter()
            .enumerate()
            .all(|(i, x)| !a[..i].iter().any(|t| t.suit == x.suit));
    }
    let low = a.iter().map(|t| t.rank).min().unwrap();
    (low..low + a.len()).all(|k| a.iter().any(|t| t.suit == a[0].suit && t.rank == k))
}

fn playing(t: &Tile) -> Value {
    if t.id == 52 {
        return json!({"id":"J1","rank":"👻","suit":""});
    }
    let suit = ["s", "h", "c", "d"][t.suit];
    let rank = [
        "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K",
    ][t.rank];
    json!({"rank":rank,"suit":suit,"id":format!("{rank}{suit}")})
}

fn pair(hand: &mut Vec<Tile>, t: Tile) {
    if let Some(i) = hand.iter().position(|x| x.rank == t.rank) {
        hand.remove(i);
    } else {
        hand.push(t)
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Cards {
    hands: Vec<Vec<Tile>>,
    deck: Vec<Tile>,
    piles: Vec<Vec<Tile>>,
    discard: Vec<Tile>,
    top: Tile,
    suit: usize,
    passes: usize,
    plays: usize,
    rank: usize,
    claim: Option<(usize, usize)>,
    health: Vec<usize>,
    guard: Vec<usize>,
    loser: Option<usize>,
}

impl Cards {
    fn target(&self, p: usize) -> Option<usize> {
        let n = self.hands.len();
        (1..n)
            .map(|d| (d + p) % n)
            .find(|&j| !self.hands[j].is_empty())
    }
    fn draw(&mut self, r: &mut Round, p: usize) {
        if let Some(t) = self.deck.pop() {
            self.hands[p].push(t);
            self.passes = 0
        } else {
            self.passes += 1;
            if self.passes == r.n() {
                r.scores = self.hands.iter().map(|h| -(h.len() as i64)).collect();
                r.score()
            }
        }
    }
    fn lay(&mut self, p: usize, m: &Value) -> Result<()> {
        let h = &self.hands[p];
        let ids = m["cards"].as_array().ok_or(INVALID)?;
        check((1..=h.len()).contains(&ids.len()))?;
        let mut chosen = vec![false; h.len()];
        let mut tiles = vec![];
        for v in ids {
            let i = index(v, h.len())?;
            check(!chosen[i])?;
            chosen[i] = true;
            tiles.push(h[i]);
        }
        let pile = match kind(m) {
            "lay" => self.piles.len(),
            "extend" if ids.len() == 1 => {
                let i = index(&m["target"], self.piles.len())?;
                tiles.extend(&self.piles[i]);
                i
            }
            _ => return Err(INVALID),
        };
        check(fits(&tiles))?;
        tiles.sort_by_key(|x| x.rank);
        if pile == self.piles.len() {
            self.piles.push(tiles)
        } else {
            self.piles[pile] = tiles
        }
        let mut mask = chosen.into_iter();
        self.hands[p].retain(|_| !mask.next().unwrap());
        self.passes = 0;
        Ok(())
    }
}

impl Play for Cards {
    fn deal(id: &str, r: &mut Round, _: &[usize]) -> Self {
        let n = r.n();
        let mut hands = vec![vec![]; n];
        let mut deck = if id == "oldmaid" { vec![] } else { deck() };
        if id == "oldmaid" {
            let mut a: Vec<_> = (0..53)
                .map(|id| Tile {
                    id,
                    rank: id / 4,
                    suit: id % 4,
                })
                .collect();
            shuffle(&mut a);
            for (i, t) in a.into_iter().enumerate() {
                pair(&mut hands[i % n], t)
            }
            r.turn = hands.iter().position(|h| !h.is_empty()).unwrap() as i64;
        } else {
            for h in &mut hands {
                *h = deck.drain(..if id == "runs" { 8 } else { 5 }).collect()
            }
        }
        let top = deck.pop().unwrap_or_else(|| tile(0));
        let loser = if id == "oldmaid" && hands.iter().filter(|h| !h.is_empty()).count() == 1 {
            r.winner = Some(-1);
            Some(r.turn as usize)
        } else {
            None
        };
        Self {
            hands,
            deck,
            piles: vec![],
            discard: vec![],
            top,
            suit: top.suit,
            passes: 0,
            plays: 0,
            rank: random(3),
            claim: None,
            health: vec![5; n],
            guard: vec![0; n],
            loser,
        }
    }
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let mut next = (p + 1) % r.n();
        let action = kind(m);
        match id {
            "oldmaid" => {
                let t = self.target(p).ok_or(INVALID)?;
                let i = index(&m["cardIndex"], self.hands[t].len())?;
                let drawn = self.hands[t].remove(i);
                pair(&mut self.hands[p], drawn);
                if self.hands.iter().filter(|h| !h.is_empty()).count() == 1 {
                    self.loser = self.hands.iter().position(|h| !h.is_empty());
                    r.winner = Some(-1)
                } else {
                    next = self.target(p).unwrap()
                }
            }
            "runs" | "prism" if action == "draw" => {
                if self.deck.is_empty() && !self.discard.is_empty() {
                    std::mem::swap(&mut self.deck, &mut self.discard);
                    shuffle(&mut self.deck)
                }
                self.draw(r, p)
            }
            "runs" => {
                self.lay(p, m)?;
                if self.hands[p].is_empty() {
                    r.win(p)
                }
            }
            "prism" => {
                let i = index(&m["card"], self.hands[p].len())?;
                let t = self.hands[p][i];
                check(t.suit == self.suit || t.rank == self.top.rank)?;
                self.discard.push(self.top);
                self.top = self.hands[p].remove(i);
                self.passes = 0;
                self.plays += 1;
                self.suit = (t.suit + usize::from(self.plays.is_multiple_of(3))) % 4;
                if t.rank == 0 {
                    next = p
                }
                if self.hands[p].is_empty() {
                    r.win(p)
                }
            }
            "bluff" => {
                if let Some((last, val)) = self.claim {
                    check(matches!(action, "accept" | "challenge"))?;
                    let truth = val == self.rank;
                    r.note = Some(if action == "challenge" {
                        let (win, lose) = if truth { (last, p) } else { (p, last) };
                        r.scores[win] += 1;
                        if r.scores[win] >= 3 {
                            r.win(win)
                        }
                        self.hands[lose].extend(&deck()[..2]);
                        format!("Claim was {truth}.")
                    } else {
                        "Claim accepted.".into()
                    });
                    if self.hands[last].is_empty() {
                        r.win(last)
                    }
                    self.rank = (self.rank + 1) % 3;
                    self.claim = None;
                    next = p;
                } else {
                    let i = index(&m["card"], self.hands[p].len())?;
                    self.claim = Some((p, self.hands[p].remove(i).rank % 3))
                }
            }
            "realm" => {
                let i = index(&m["card"], self.hands[p].len())?;
                let attack = self.hands[p][i].rank % 3;
                if attack == 1 {
                    self.guard[p] = (self.guard[p] + 2).min(4)
                } else {
                    let t = index(&m["target"], r.n())?;
                    check(t != p && self.health[t] > 0)?;
                    let damage = if attack == 2 {
                        1
                    } else {
                        let block = self.guard[t].min(2);
                        self.guard[t] -= block;
                        2 - block
                    };
                    self.health[t] = self.health[t].saturating_sub(damage);
                }
                self.hands[p][i] = tile(random(72));
                if self.health.iter().filter(|&&x| x > 0).count() == 1 {
                    r.win(p)
                }
                while self.health[next] == 0 {
                    next = (next + 1) % r.n()
                }
            }
            _ => return Err(INVALID),
        }
        r.turn = next as i64;
        r.step += 1;
        Ok(())
    }
    fn view(&self, id: &str, r: &Round, p: usize) -> Value {
        let sizes: Vec<_> = self.hands.iter().map(Vec::len).collect();
        if id == "oldmaid" {
            return json!({
                "myHand": self.hands[p].iter().map(playing).collect::<Vec<_>>(),
                "handSizes": sizes,
                "target": self.target(r.turn as usize),
                "loser": self.loser
            });
        }
        let mut v = json!({"hand":self.hands[p],"counts":sizes,"scores":r.scores,"remaining":self.deck.len()});
        match id {
            "runs" => v["piles"] = json!(self.piles),
            "prism" => {
                v["top"] = json!(self.top);
                v["suit"] = json!(self.suit);
                v["plays"] = json!(self.plays)
            }
            "bluff" => {
                v["rank"] = json!(self.rank);
                v["claim"] = json!(self.claim.map(|x| x.0))
            }
            _ => {
                v["health"] = json!(self.health);
                v["guard"] = json!(self.guard)
            }
        }
        v
    }
    fn bot(&self, id: &str, _: &Round, p: usize) -> Option<Value> {
        let h = &self.hands[p];
        Some(match id {
            "oldmaid" => json!({"cardIndex":random(self.hands[self.target(p)?].len())}),
            "prism" => h
                .iter()
                .position(|c| c.rank == self.top.rank || c.suit == self.suit)
                .map_or(json!({"type":"draw"}), |i| json!({"card":i})),
            "bluff" if self.claim.is_some() => {
                json!({"type":if random(2)==0{"accept"}else{"challenge"}})
            }
            "bluff" => json!({"card":0}),
            "realm" => {
                json!({"card":0,"target":(0..self.health.len()).filter(|&j|j!=p&&self.health[j]>0).choose(&mut rand::thread_rng())?})
            }
            _ => {
                for i in 0..h.len() {
                    for j in i + 1..h.len() {
                        for k in j + 1..h.len() {
                            if fits(&[h[i], h[j], h[k]]) {
                                return Some(json!({"type":"lay","cards":[i,j,k]}));
                            }
                        }
                    }
                }
                json!({"type":"draw"})
            }
        })
    }
}

#[derive(Serialize, Deserialize)]
pub(super) enum Guess {
    Number {
        bomb: usize,
        low: usize,
        high: usize,
        lives: Vec<usize>,
        round: usize,
    },
    Fuse {
        wire: usize,
        value: usize,
        hearts: Vec<usize>,
        shields: Vec<usize>,
    },
    Cipher {
        rows: Vec<[usize; 3]>,
        open: Vec<[bool; 3]>,
    },
}

impl Play for Guess {
    fn deal(id: &str, r: &mut Round, _: &[usize]) -> Self {
        let n = r.n();
        match id {
            "numberbomb" => Self::Number {
                bomb: 1 + random(100),
                low: 1,
                high: 100,
                lives: vec![3; n],
                round: 1,
            },
            "fuse" => Self::Fuse {
                wire: 3 + random(8),
                value: 0,
                hearts: vec![2; n],
                shields: vec![1; n],
            },
            _ => Self::Cipher {
                rows: (0..n)
                    .map(|_| {
                        let mut a = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
                        shuffle(&mut a);
                        let mut row = [a[0], a[1], a[2]];
                        row.sort();
                        row
                    })
                    .collect(),
                open: vec![[false; 3]; n],
            },
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let n = r.n();
        let mut next = (p + 1) % n;
        match self {
            Self::Number {
                bomb,
                low,
                high,
                lives,
                round,
            } => {
                let g = index(&m["guess"], *high + 1)?;
                check(g >= *low)?;
                let msg = if g == *bomb {
                    lives[p] -= 1;
                    let left = lives.iter().filter(|&&l| l > 0).count();
                    if left == 0 {
                        r.winner = Some(-2)
                    } else if n > 1 && left == 1 {
                        r.win(lives.iter().position(|&l| l > 0).unwrap())
                    } else {
                        *bomb = 1 + random(100);
                        *low = 1;
                        *high = 100;
                        *round += 1;
                        next = p
                    }
                    "Bomb! Lost a life."
                } else if g > *bomb {
                    *high = g - 1;
                    "Too high."
                } else {
                    *low = g + 1;
                    "Too low."
                };
                r.note = Some(format!("P{} guessed {g} · {msg}", p + 1));
                if r.winner.is_none() {
                    while lives[next] == 0 {
                        next = (next + 1) % n
                    }
                }
            }
            Self::Fuse {
                wire,
                value,
                hearts,
                shields,
            } => {
                if kind(m) == "shield" && shields[p] > 0 {
                    shields[p] = 0;
                    *value = 0;
                    *wire = 3 + random(8);
                    r.note = Some("Shield used. Meter reset.".into())
                } else {
                    let add = index(&m["add"], 3)?;
                    check(add > 0)?;
                    *value += add;
                    r.note = Some(format!("P{} added {add}", p + 1));
                    if *value >= *wire {
                        hearts[p] -= 1;
                        r.note = Some(format!("Tripped at {wire}! P{} lost a heart.", p + 1));
                        *wire = 3 + random(8);
                        *value = 0
                    }
                }
                while hearts[next] == 0 {
                    next = (next + 1) % n
                }
                if hearts.iter().filter(|&&v| v > 0).count() == 1 {
                    r.win(next)
                }
            }
            Self::Cipher { rows, open } => {
                let t = index(&m["target"], n)?;
                let j = index(&m["slot"], 3)?;
                let g = index(&m["guess"], 10)?;
                check(t != p && !open[t][j])?;
                let hit = rows[t][j] == g;
                open[t][j] = hit;
                r.scores[p] += if hit { 2 } else { -1 };
                r.note = Some(format!(
                    "P{} guessed {g} {}.",
                    p + 1,
                    if hit { "correctly" } else { "incorrectly" }
                ));
                match open.iter().filter(|a| a.contains(&false)).count() {
                    0 => r.score(),
                    1 if open[next].contains(&false) => next = (next + 1) % n,
                    _ => {}
                }
            }
        }
        r.turn = next as i64;
        r.step += 1;
        Ok(())
    }
    fn view(&self, _: &str, r: &Round, p: usize) -> Value {
        match self {
            Self::Number {
                low,
                high,
                lives,
                round,
                ..
            } => {
                json!({"low":low,"high":high,"lives":lives,"round":round,"messages":[{"text":r.note}]})
            }
            Self::Fuse {
                hearts,
                shields,
                value,
                ..
            } => json!({"hearts":hearts,"shields":shields,"value":value,"scores":r.scores}),
            Self::Cipher { rows, open } => {
                let shown: Vec<_> = rows
                    .iter()
                    .enumerate()
                    .map(|(i, row)| {
                        std::array::from_fn::<_, 3, _>(|j| {
                            if i == p || open[i][j] {
                                json!(row[j])
                            } else if row[j] % 2 == 0 {
                                json!("Even")
                            } else {
                                json!("Odd")
                            }
                        })
                    })
                    .collect();
                json!({"rows":shown,"open":open,"scores":r.scores})
            }
        }
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        Some(match self {
            Self::Number { low, high, .. } => json!({"guess":(low+high)/2}),
            Self::Fuse { value, shields, .. } => {
                if *value >= 5 && shields[p] > 0 {
                    json!({"type":"shield"})
                } else {
                    json!({"add":if *value<3{2}else{1}})
                }
            }
            Self::Cipher { rows, open } => {
                let t = (0..rows.len())
                    .filter(|&i| i != p && open[i].contains(&false))
                    .choose(&mut rand::thread_rng())?;
                let j = open[t].iter().position(|&x| !x)?;
                json!({"target":t,"slot":j,"guess":2*random(5)+rows[t][j]%2})
            }
        })
    }
}
