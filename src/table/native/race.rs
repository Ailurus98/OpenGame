use super::*;
#[derive(Serialize, Deserialize)]
pub(super) struct Race(Vec<Lane>);
#[derive(Serialize, Deserialize)]
struct Lane {
    out: bool,
    board: Vec<usize>,
    x: usize,
    y: usize,
    orb: usize,
    stacks: Vec<Vec<usize>>,
    tray: Vec<usize>,
}

const DIRS: [&str; 4] = ["down", "left", "right", "up"];
impl Lane {
    fn spawn(&mut self) {
        if let Some(i) = (0..16)
            .filter(|&i| self.board[i] == 0)
            .choose(&mut rand::thread_rng())
        {
            self.board[i] = if random(10) == 0 { 4 } else { 2 }
        }
    }
    fn slide(&self, dir: &str) -> Option<(Vec<usize>, i64)> {
        let mut board = vec![0; 16];
        let mut points = 0;
        for line in 0..4 {
            let cell = |k: usize| {
                let j = if matches!(dir, "right" | "down") {
                    3 - k
                } else {
                    k
                };
                if matches!(dir, "up" | "down") {
                    line + 4 * j
                } else {
                    4 * line + j
                }
            };
            let mut values = (0..4)
                .map(|k| self.board[cell(k)])
                .filter(|&x| x != 0)
                .peekable();
            let mut k = 0;
            while let Some(mut v) = values.next() {
                if values.peek() == Some(&v) {
                    values.next();
                    v *= 2;
                    points += v as i64
                }
                board[cell(k)] = v;
                k += 1;
            }
        }
        (self.board != board).then_some((board, points))
    }
    fn fall(&mut self, drop: bool) -> i64 {
        while self.y < 7 && self.board[self.x + 6 * (self.y + 1)] == 0 {
            self.y += 1;
            if !drop {
                return 0;
            }
        }
        let cell = self.x + self.y * 6;
        self.board[cell] = self.orb;
        // Flood-fill only the connected component containing the new orb.
        let mut group = vec![cell];
        let mut k = 0;
        while k < group.len() {
            let i = group[k];
            k += 1;
            for j in [i.wrapping_sub(6), i + 6, i.wrapping_sub(1), i + 1] {
                if j < 48
                    && (i % 6).abs_diff(j % 6) <= 1
                    && self.board[j] == self.orb
                    && !group.contains(&j)
                {
                    group.push(j)
                }
            }
        }
        let mut points = i64::from(drop);
        if group.len() >= 3 {
            points += 3 * group.len() as i64;
            for i in group {
                self.board[i] = 0
            }
            for x in 0..6 {
                let mut dest = 8;
                for y in (0..8).rev() {
                    let i = x + 6 * y;
                    if self.board[i] != 0 {
                        dest -= 1;
                        self.board.swap(i, x + 6 * dest)
                    }
                }
            }
        }
        self.x = 2;
        self.y = 0;
        self.orb = 1 + random(4);
        self.out = self.board[2] != 0;
        points
    }
}

impl Race {
    fn finish(&self, id: &str, r: &mut Round) {
        let mut active = self.0.iter().enumerate().filter(|(_, g)| !g.out);
        match active.next() {
            None if r.n() == 1 => r.winner = Some(-2),
            None => r.score(),
            Some((i, _)) if id == "orbit" && r.n() > 1 && active.next().is_none() => r.win(i),
            _ if id == "orbit" && r.scores.iter().any(|&x| x >= 60) => r.score(),
            _ => {}
        }
    }
}

impl Play for Race {
    fn deal(id: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        let mut src: Vec<_> = (0..42).map(|i| i % 7).collect();
        shuffle(&mut src);
        Self(
            (0..r.n())
                .map(|_| {
                    let mut lane = Lane {
                        out: false,
                        board: vec![],
                        x: 2,
                        y: 0,
                        orb: 1 + random(4),
                        stacks: vec![],
                        tray: vec![],
                    };
                    match id {
                        "tray" => lane.stacks = src.chunks(6).map(|a| a.to_vec()).collect(),
                        "merge" => {
                            lane.board = vec![0; 16];
                            lane.spawn();
                            lane.spawn()
                        }
                        _ => lane.board = vec![0; 48],
                    }
                    lane
                })
                .collect(),
        )
    }
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let g = &mut self.0[p];
        check(!g.out)?;
        let dir = m["direction"].as_str().unwrap_or_default();
        match id {
            "tray" => {
                let i = index(&m["stack"], 7)?;
                let t = g.stacks[i].pop().ok_or(INVALID)?;
                g.tray.push(t);
                g.tray.sort_unstable();
                if g.tray.iter().filter(|&&x| x == t).count() == 3 {
                    g.tray.retain(|&x| x != t);
                    r.scores[p] += 3
                }
                g.out = g.tray.len() == 7;
                if r.scores[p] == 42 {
                    r.win(p)
                }
            }
            "merge" => {
                check(DIRS.contains(&dir))?;
                let (board, points) = g.slide(dir).ok_or(INVALID)?;
                g.board = board;
                r.scores[p] += points;
                g.spawn();
                g.out = !g.board.contains(&0)
                    && (0..16).all(|i| {
                        (i >= 12 || g.board[i] != g.board[i + 4])
                            && (i % 4 == 3 || g.board[i] != g.board[i + 1])
                    });
                if g.board.contains(&2048) {
                    r.win(p)
                }
            }
            _ if dir == "down" => r.scores[p] += g.fall(true),
            _ => {
                let x = match dir {
                    "left" if g.x > 0 => g.x - 1,
                    "right" if g.x < 5 => g.x + 1,
                    _ => return Err(INVALID),
                };
                check(g.board[x + 6 * g.y] == 0)?;
                g.x = x;
            }
        }
        self.finish(id, r);
        Ok(())
    }
    fn tick(&mut self, id: &str, r: &mut Round) -> Result<()> {
        check(id == "orbit")?;
        for (lane, score) in self.0.iter_mut().zip(&mut r.scores) {
            if !lane.out {
                *score += lane.fall(false)
            }
        }
        self.finish(id, r);
        Ok(())
    }
    fn view(&self, id: &str, r: &Round, p: usize) -> Value {
        let g = &self.0[p];
        let mut v = match id {
            "tray" => json!({"stacks":g.stacks,"tray":g.tray}),
            "merge" => json!({"board":g.board}),
            _ => json!({"board":g.board,"x":g.x,"y":g.y,"orb":g.orb}),
        };
        v["out"] = json!(g.out);
        v["scores"] = json!(r.scores);
        v
    }
    fn bot(&self, id: &str, _: &Round, p: usize) -> Option<Value> {
        let g = &self.0[p];
        if g.out {
            return None;
        }
        Some(match id {
            "tray" => {
                let i = (0..7)
                    .filter(|&i| !g.stacks[i].is_empty())
                    .max_by_key(|&i| {
                        g.tray
                            .iter()
                            .filter(|t| Some(*t) == g.stacks[i].last())
                            .count()
                    })?;
                json!({"stack":i})
            }
            "merge" => json!({"direction":DIRS.iter().find(|d|g.slide(d).is_some())?}),
            _ => {
                let d = match random(3) {
                    0 if g.x > 0 && g.board[g.x - 1 + 6 * g.y] == 0 => "left",
                    1 if g.x < 5 && g.board[g.x + 1 + 6 * g.y] == 0 => "right",
                    _ => "down",
                };
                json!({"direction":d})
            }
        })
    }
}
