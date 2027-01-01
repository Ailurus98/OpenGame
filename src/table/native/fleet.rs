use super::*;
const TYPES: [&str; 7] = [
    "Carrier",
    "Dreadnought",
    "Cruiser",
    "Submarine",
    "Frigate",
    "Corvette",
    "Patrol",
];
const SIZES: [usize; 7] = [6, 5, 4, 4, 3, 3, 2];
type Yard = Vec<Vec<usize>>;
fn line(start: usize, vertical: bool, len: usize) -> Option<Vec<usize>> {
    let (offset, stride) = if vertical {
        (start / 12, 12)
    } else {
        (start % 12, 1)
    };
    (offset + len <= 12).then(|| (0..len).map(|i| start + i * stride).collect())
}
static PATHS: LazyLock<Vec<Yard>> = LazyLock::new(|| {
    SIZES
        .iter()
        .map(|&len| {
            (0..144)
                .flat_map(|i| [line(i, false, len), line(i, true, len)])
                .flatten()
                .collect()
        })
        .collect()
});
fn deploy() -> Yard {
    let mut used = [false; 144];
    PATHS
        .iter()
        .map(|paths| {
            let ship = paths
                .iter()
                .filter(|a| a.iter().all(|&x| !used[x]))
                .choose(&mut rand::thread_rng())
                .unwrap();
            for &i in ship {
                used[i] = true
            }
            ship.clone()
        })
        .collect()
}

fn zone(i: usize) -> Vec<usize> {
    (0usize..144)
        .filter(|j| (j % 12).abs_diff(i % 12) <= 1 && (j / 12).abs_diff(i / 12) <= 1)
        .collect()
}

#[derive(Serialize, Deserialize)]
struct Scan {
    cell: usize,
    area: Vec<usize>,
    count: usize,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Fleet {
    yards: [Yard; 2],
    ready: [bool; 2],
    shots: [Vec<usize>; 2],
    scans: [Vec<Scan>; 2],
    log: Vec<Value>,
}

impl Fleet {
    fn hits(&self, p: usize) -> Vec<usize> {
        self.shots[p]
            .iter()
            .copied()
            .filter(|t| self.yards[1 - p].iter().any(|a| a.contains(t)))
            .collect()
    }
    fn sunk(&self, p: usize, i: usize) -> bool {
        self.yards[1 - p][i]
            .iter()
            .all(|x| self.shots[p].contains(x))
    }
    fn place(&mut self, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        check(!self.ready[p])?;
        match kind(m) {
            "shuffle" => self.yards[p] = deploy(),
            "ready" => {
                self.ready[p] = true;
                if self.ready == [true; 2] {
                    r.turn = 0
                }
            }
            "place" => {
                let i = index(&m["ship"], 7)?;
                let cells = line(
                    index(&m["cell"], 144)?,
                    m["vertical"].as_bool().ok_or(INVALID)?,
                    SIZES[i],
                )
                .ok_or(INVALID)?;
                check(
                    self.yards[p]
                        .iter()
                        .enumerate()
                        .all(|(j, a)| i == j || a.iter().all(|x| !cells.contains(x))),
                )?;
                self.yards[p][i] = cells;
            }
            _ => return Err(INVALID),
        }
        Ok(())
    }
}

impl Play for Fleet {
    fn deal(_: &str, r: &mut Round, _: &[usize]) -> Self {
        r.turn = -1;
        Self {
            yards: [deploy(), deploy()],
            ready: [false; 2],
            shots: Default::default(),
            scans: Default::default(),
            log: vec![],
        }
    }
    fn play(&mut self, _: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        if r.turn < 0 {
            self.place(r, p, m)?;
            r.step += 1;
            return Ok(());
        }
        let cell = index(&m["cell"], 144)?;
        let yard = &self.yards[1 - p];
        let result = match kind(m) {
            "scan" => {
                let area = zone(cell);
                let scans = &mut self.scans[p];
                check(area.len() == 9 && scans.len() < 2 && scans.iter().all(|s| s.cell != cell))?;
                let count = yard.iter().flatten().filter(|x| area.contains(x)).count();
                scans.push(Scan { cell, area, count });
                "Sonar sweep".to_string()
            }
            "fire" => {
                check(!self.shots[p].contains(&cell))?;
                self.shots[p].push(cell);
                let hit = match yard.iter().position(|a| a.contains(&cell)) {
                    None => "Miss".into(),
                    Some(i) if self.sunk(p, i) => format!("{} sunk", TYPES[i]),
                    _ => "Hit".into(),
                };
                if (0..7).all(|i| self.sunk(p, i)) {
                    r.win(p)
                }
                format!(
                    "{}{} · {hit}",
                    (b'A' + (cell / 12) as u8) as char,
                    cell % 12 + 1
                )
            }
            _ => return Err(INVALID),
        };
        self.log.insert(0, json!({"p":p,"result":result}));
        self.log.truncate(6);
        r.step += 1;
        r.next(p);
        Ok(())
    }
    fn view(&self, _: &str, r: &Round, p: usize) -> Value {
        let contacts: Vec<_> = self.yards[1 - p]
            .iter()
            .enumerate()
            .map(|(i, a)| (r.winner.is_some() || self.sunk(p, i)).then_some(a))
            .collect();
        json!({
            "phase": if r.turn<0{"deploy"}else if r.winner.is_some(){"over"}else{"battle"},
            "ready": self.ready,
            "side": 12,
            "types": TYPES,
            "sizes": SIZES,
            "home": self.yards[p],
            "incoming": self.shots[1-p],
            "shots": self.shots[p],
            "hits": self.hits(p),
            "scans": self.scans[p],
            "log": self.log,
            "contacts": contacts
        })
    }
    fn bot(&self, _: &str, r: &Round, p: usize) -> Option<Value> {
        if r.turn < 0 {
            return (!self.ready[p]).then(|| json!({"type":"ready"}));
        }
        let shots = &self.shots[p];
        let scans = &self.scans[p];
        let hits = self.hits(p);
        let mut blocked = [false; 144];
        let mut weight = [0usize; 144];
        for &x in shots {
            blocked[x] = true
        }
        let mut wounds = [false; 144];
        for &x in &hits {
            if !(0..7).any(|i| self.sunk(p, i) && self.yards[1 - p][i].contains(&x)) {
                blocked[x] = false;
                wounds[x] = true
            }
        }
        for s in scans {
            let left = s.count - s.area.iter().filter(|i| hits.contains(i)).count();
            for &i in &s.area {
                if left == 0 && !wounds[i] {
                    blocked[i] = true
                }
                weight[i] += 25 * left
            }
        }
        if !wounds.contains(&true) && scans.len() < 2 && shots.len() >= 15 * scans.len() {
            if let Some(cell) = [26, 30, 33, 62, 66, 69, 110, 114, 117]
                .into_iter()
                .filter(|&i| {
                    zone(i)
                        .iter()
                        .all(|x| !shots.contains(x) && scans.iter().all(|s| !s.area.contains(x)))
                })
                .choose(&mut rand::thread_rng())
            {
                return Some(json!({"type":"scan","cell":cell}));
            }
        }
        for (j, paths) in PATHS.iter().enumerate() {
            if self.sunk(p, j) {
                continue;
            }
            for a in paths {
                if a.iter().any(|&x| blocked[x]) {
                    continue;
                }
                let h = a.iter().filter(|&&x| wounds[x]).count();
                for &x in a {
                    weight[x] += 1 + 100 * h * h
                }
            }
        }
        let cell = (0..144)
            .filter(|&i| !blocked[i] && !shots.contains(&i))
            .max_by_key(|&i| (weight[i], random(1000)))?;
        Some(json!({"type":"fire","cell":cell}))
    }
}
