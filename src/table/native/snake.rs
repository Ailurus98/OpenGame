use super::*;
use std::collections::HashSet;
#[derive(Serialize, Deserialize, Copy, Clone, PartialEq, Eq, Hash)]
struct Point {
    x: i32,
    y: i32,
}

#[derive(Serialize, Deserialize, Copy, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Dir {
    Left,
    Right,
    Up,
    Down,
}
use Dir::*;
impl Point {
    fn step(self, d: Dir) -> Self {
        let (dx, dy) = match d {
            Left => (-1, 0),
            Right => (1, 0),
            Up => (0, -1),
            Down => (0, 1),
        };
        Self {
            x: self.x + dx,
            y: self.y + dy,
        }
    }
    fn inside(self) -> bool {
        (0..28).contains(&self.x) && (0..20).contains(&self.y)
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Snake {
    player: usize,
    body: Vec<Point>,
    alive: bool,
    direction: Dir,
    next_direction: Dir,
    score: usize,
}

impl Snake {
    fn allowed(&self, d: Dir) -> bool {
        self.body[0].step(d) != self.body[1]
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct Arena {
    snakes: Vec<Snake>,
    food: Option<Point>,
    tick: usize,
}

impl Arena {
    fn spawn(&mut self) {
        let occupied: HashSet<_> = self
            .snakes
            .iter()
            .flat_map(|s| s.body.iter().copied())
            .collect();
        self.food = (0..560)
            .map(|i| Point {
                x: i % 28,
                y: i / 28,
            })
            .filter(|p| !occupied.contains(p))
            .choose(&mut rand::thread_rng());
    }
}

impl Play for Arena {
    fn deal(_: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        let starts = [
            (3, 3, Right, Left),
            (24, 16, Left, Right),
            (24, 3, Down, Up),
            (3, 16, Up, Down),
            (14, 3, Down, Up),
            (14, 16, Up, Down),
        ];
        let snakes = starts
            .into_iter()
            .take(r.n())
            .enumerate()
            .map(|(player, (x, y, direction, back))| {
                let h = Point { x, y };
                Snake {
                    player,
                    body: vec![h, h.step(back), h.step(back).step(back)],
                    alive: true,
                    direction,
                    next_direction: direction,
                    score: 0,
                }
            })
            .collect();
        let mut a = Self {
            snakes,
            food: None,
            tick: 0,
        };
        a.spawn();
        a
    }
    fn play(&mut self, _: &str, _: &mut Round, p: usize, m: &Value) -> Result<()> {
        let d = serde_json::from_value(m["direction"].clone()).map_err(|_| INVALID)?;
        let s = &mut self.snakes[p];
        check(s.alive && s.allowed(d))?;
        s.next_direction = d;
        Ok(())
    }
    fn tick(&mut self, _: &str, r: &mut Round) -> Result<()> {
        let heads: Vec<_> = self
            .snakes
            .iter()
            .map(|s| s.body[0].step(s.next_direction))
            .collect();
        let mut crash: Vec<_> = self
            .snakes
            .iter()
            .map(|s| {
                !s.alive
                    || !heads[s.player].inside()
                    || self.snakes.iter().any(|t| {
                        t.alive && t.player != s.player && heads[t.player] == heads[s.player]
                    })
            })
            .collect();
        // Crashed snakes keep their tails, potentially blocking another move.
        loop {
            let mut blocked = HashSet::new();
            for (i, s) in self.snakes.iter().enumerate() {
                let vacates = !crash[i] && Some(heads[i]) != self.food;
                blocked.extend(
                    s.body[..s.body.len() - usize::from(vacates)]
                        .iter()
                        .copied(),
                );
            }
            let mut changed = false;
            for (i, c) in crash.iter_mut().enumerate() {
                if !*c && blocked.contains(&heads[i]) {
                    *c = true;
                    changed = true
                }
            }
            if !changed {
                break;
            }
        }
        let mut ate = false;
        for (i, s) in self.snakes.iter_mut().enumerate() {
            s.alive = !crash[i];
            if !s.alive {
                continue;
            }
            s.direction = s.next_direction;
            s.body.insert(0, heads[i]);
            if Some(heads[i]) == self.food {
                s.score += 1;
                ate = true
            } else {
                s.body.pop();
            }
        }
        if ate {
            self.spawn()
        }
        self.tick += 1;
        let living: Vec<_> = self.snakes.iter().filter(|s| s.alive).collect();
        if living.len() <= 1 {
            r.winner = Some(living.first().map_or(-1, |s| s.player as i64))
        } else if self.tick >= 1500 {
            r.winner = Some(leader(
                &self
                    .snakes
                    .iter()
                    .map(|s| if s.alive { s.body.len() as i64 } else { 0 })
                    .collect::<Vec<_>>(),
            ))
        }
        Ok(())
    }
    fn view(&self, _: &str, _: &Round, _: usize) -> Value {
        json!({
            "width": 28,
            "height": 20,
            "snakes": self.snakes,
            "food": self.food,
            "tick": self.tick,
            "timeLimitTicks": 1500,
            "realtime": true
        })
    }
    fn bot(&self, _: &str, _: &Round, p: usize) -> Option<Value> {
        let s = &self.snakes[p];
        if !s.alive {
            return None;
        }
        let safe = |d: &Dir| {
            let h = s.body[0].step(*d);
            h.inside() && !self.snakes.iter().any(|other| other.body.contains(&h))
        };
        let d = if safe(&s.direction) && random(4) != 0 {
            s.direction
        } else {
            [Left, Right, Up, Down]
                .into_iter()
                .filter(safe)
                .choose(&mut rand::thread_rng())
                .unwrap_or(s.direction)
        };
        Some(json!({"direction":d}))
    }
}
