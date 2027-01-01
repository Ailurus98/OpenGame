use super::*;
#[derive(Serialize, Deserialize, Clone, Copy)]
struct Car {
    cap: usize,
    points: i64,
}

#[derive(Serialize, Deserialize, Default)]
pub(super) struct Room {
    phase: String,
    roles: Vec<String>,
    alive: Vec<bool>,
    left: u64,
    period: String,
    ballot: usize,
    ballots: Vec<Option<usize>>,
    tally: Option<Vec<usize>>,
    round: usize,
    picks: Vec<Option<usize>>,
    last: Option<Value>,
    beacon: usize,
    demand: usize,
    charge: Vec<usize>,
    cleared: usize,
    cars: Vec<Car>,
}

impl Room {
    fn tally(&mut self) {
        let n = self.alive.len();
        let mut counts = vec![0; n + 1];
        for &i in self.ballots.iter().flatten() {
            counts[i] += 1
        }
        self.tally = Some(counts);
        self.ballots.clear();
        self.phase = "room".into()
    }
    fn pause(&mut self, r: &mut Round, time: u64) {
        if r.deadline > 0 {
            self.left = r.deadline.saturating_sub(time);
            r.deadline = 0
        }
    }
    fn mafia(&mut self, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let n = r.n();
        let time = now();
        let action = kind(m);
        if self.phase == "setup" {
            check(p == 0 && action == "deal")?;
            let moderator = m["moderator"] == true;
            let total = n - usize::from(moderator);
            let count = index(&m["mafia"], (total - 1) / 2 + 1)?;
            check(total >= 4 && count > 0)?;
            let mut roles = vec!["Mafia".to_string(); count];
            if m["doctor"] == true {
                roles.push("Doctor".into())
            }
            if m["detective"] == true {
                roles.push("Detective".into())
            }
            roles.resize(total, "Citizen".into());
            shuffle(&mut roles);
            if moderator {
                roles.insert(0, "Moderator".into())
            }
            self.alive = roles.iter().map(|x| x != "Moderator").collect();
            self.roles = roles;
            self.phase = "room".into();
            self.period = "Discussion".into();
            self.left = 120000;
            return Ok(());
        }
        if self.phase == "vote" && action == "vote" {
            check(m["ballot"] == self.ballot && self.alive[p] && self.ballots[p].is_none())?;
            let t = if m["target"] == -1 {
                n
            } else {
                let t = index(&m["target"], n)?;
                check(t != p && self.alive[t])?;
                t
            };
            self.ballots[p] = Some(t);
            if self
                .ballots
                .iter()
                .zip(&self.alive)
                .all(|(b, a)| !*a || b.is_some())
            {
                self.tally()
            }
            return Ok(());
        }
        check(p == 0)?;
        match action {
            "finish" => {
                self.phase = "finished".into();
                r.deadline = 0;
                r.winner = Some(-4)
            }
            "close" if self.phase == "vote" => self.tally(),
            "cancel" if self.phase == "vote" => {
                self.phase = "room".into();
                self.ballots.clear()
            }
            _ if self.phase == "vote" => return Err(INVALID),
            "open" => {
                self.phase = "vote".into();
                self.ballot += 1;
                self.ballots = vec![None; n];
                self.tally = None;
                self.pause(r, time)
            }
            "toggle" => {
                let t = index(&m["seat"], n)?;
                check(
                    self.roles[t] != "Moderator"
                        && (!self.alive[t] || self.alive.iter().filter(|&&x| x).count() > 2),
                )?;
                self.alive[t] = !self.alive[t]
            }
            "clock" => {
                let secs = index(&m["seconds"], 1801)?;
                let period = m["period"].as_str().ok_or(INVALID)?;
                check(secs >= 10 && matches!(period, "Night" | "Discussion"))?;
                self.period = period.into();
                self.left = secs as u64 * 1000;
                r.deadline = time + self.left
            }
            "pause" if r.deadline != 0 => self.pause(r, time),
            "resume" if r.deadline == 0 && self.left > 0 => r.deadline = time + self.left,
            "extend" => {
                let active = r.deadline != 0;
                self.pause(r, time);
                self.left = (self.left + 30000).min(1800000);
                if active {
                    r.deadline = time + self.left
                }
            }
            _ => return Err(INVALID),
        }
        Ok(())
    }
    fn start(&mut self, id: &str, n: usize) {
        self.round += 1;
        self.picks = vec![None; n];
        match id {
            "signal100" => self.beacon = 10 + random(81),
            "pulsegrid" => {
                self.demand = (n + random((4 * n).div_ceil(5)))
                    .min(self.charge.iter().map(|&v| v.min(3)).sum())
            }
            _ => {
                self.cars = vec![
                    Car {
                        cap: 1,
                        points: 6 + random(3) as i64,
                    },
                    Car {
                        cap: n.div_ceil(2),
                        points: 3 + random(3) as i64,
                    },
                    Car {
                        cap: n,
                        points: 1 + random(2) as i64,
                    },
                ];
                shuffle(&mut self.cars)
            }
        }
    }
    fn lock(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        check(kind(m) == "lock" && m["round"] == self.round && self.picks[p].is_none())?;
        let max = match id {
            "signal100" => 100,
            "pulsegrid" => self.charge[p].min(3),
            _ => 2,
        };
        self.picks[p] = Some(index(&m["value"], max + 1)?);
        let Some(picks) = self.picks.iter().copied().collect::<Option<Vec<_>>>() else {
            return Ok(());
        };
        let n = r.n();
        let sum: usize = picks.iter().sum();
        let mut last = json!({"picks":picks,"round":self.round});
        let mut gain = vec![0; n];
        match id {
            "signal100" => {
                let target = sum + self.beacon * n;
                let distances: Vec<_> = picks
                    .iter()
                    .map(|&x| (2 * n * x).abs_diff(target))
                    .collect();
                let best = *distances.iter().min().unwrap();
                for (v, d) in gain.iter_mut().zip(distances) {
                    *v = if d == best {
                        3
                    } else if d <= 10 * n {
                        1
                    } else {
                        0
                    }
                }
                last["target"] = json!(target as f64 / (2 * n) as f64);
                last["beacon"] = json!(self.beacon)
            }
            "lasttrain" => {
                for (v, &i) in gain.iter_mut().zip(&picks) {
                    if picks.iter().filter(|&&x| x == i).count() <= self.cars[i].cap {
                        *v = self.cars[i].points
                    }
                }
                last["cars"] = json!(self.cars)
            }
            _ => {
                last["sum"] = json!(sum);
                last["demand"] = json!(self.demand);
                last["clear"] = json!(sum == self.demand);
                self.cleared += usize::from(sum == self.demand);
                for (c, x) in self.charge.iter_mut().zip(picks) {
                    *c = (*c - x + 2).min(6)
                }
            }
        }
        if id != "pulsegrid" {
            last["gain"] = json!(gain);
            for (s, g) in r.scores.iter_mut().zip(gain) {
                *s += g
            }
        }
        self.last = Some(last);
        if self.round == 6 {
            self.phase = "finished".into();
            r.winner = Some(if id == "pulsegrid" {
                -4
            } else {
                leader(&r.scores)
            })
        } else {
            self.start(id, n)
        }
        Ok(())
    }
}

impl Play for Room {
    fn deal(id: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        r.step = 1;
        let mut s = Self {
            phase: if id == "mafia" { "setup" } else { "play" }.into(),
            ..Default::default()
        };
        if id != "mafia" {
            if id == "pulsegrid" {
                s.charge = vec![5; r.n()]
            }
            s.start(id, r.n())
        }
        s
    }
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        if id == "mafia" {
            self.mafia(r, p, m)?
        } else {
            self.lock(id, r, p, m)?
        }
        r.step += 1;
        Ok(())
    }
    fn tick(&mut self, id: &str, r: &mut Round) -> Result<()> {
        check(id == "mafia" && r.deadline != 0 && now() >= r.deadline)?;
        r.deadline = 0;
        self.left = 0;
        r.step += 1;
        Ok(())
    }
    fn view(&self, id: &str, r: &Round, p: usize) -> Value {
        if id == "mafia" {
            if self.roles.is_empty() {
                return json!({"phase":"setup","n":r.n()});
            }
            let mut v = json!({
                "phase": self.phase,
                "n": r.n(),
                "role": self.roles[p],
                "moderator": self.roles[0]=="Moderator",
                "alive": self.alive,
                "ballot": self.ballot,
                "period": self.period,
                "deadline": r.deadline,
                "left": self.left,
                "tally": self.tally,
                "cast": self.ballots.iter().flatten().count(),
                "voted": self.ballots.get(p).is_some_and(Option::is_some)
            });
            if r.winner.is_some() || self.roles[p] == "Moderator" {
                v["roster"] = json!(self.roles)
            }
            return v;
        }
        let mut v = json!({
            "phase": self.phase,
            "round": self.round,
            "n": r.n(),
            "last": self.last,
            "locked": self.picks.iter().flatten().count(),
            "mine": self.picks[p]
        });
        if id == "pulsegrid" {
            v["cleared"] = json!(self.cleared);
            v["demand"] = json!(self.demand);
            v["charge"] = json!(self.charge)
        } else {
            v["scores"] = json!(r.scores);
            if id == "lasttrain" {
                v["cars"] = json!(self.cars)
            } else {
                v["beacon"] = json!(self.beacon)
            }
            if r.winner.is_some() {
                let high = r.scores.iter().max().unwrap();
                v["winners"] = json!((0..r.n())
                    .filter(|&i| r.scores[i] == *high)
                    .collect::<Vec<_>>())
            }
        }
        v
    }
    fn bot(&self, id: &str, r: &Round, p: usize) -> Option<Value> {
        if id == "mafia" || self.picks[p].is_some() {
            return None;
        }
        let value = match id {
            "signal100" => ((3 * self.beacon + 52) / 4 + random(15) - 7).min(100),
            "pulsegrid" => {
                self.charge[p].min(self.demand / r.n() + usize::from(p < self.demand % r.n()))
            }
            _ => random(3),
        };
        Some(json!({"type":"lock","round":self.round,"value":value}))
    }
}
