use super::*;
use std::collections::BTreeMap;
#[derive(Deserialize)]
struct Prompts {
    pairs: Vec<String>,
    sketch: Vec<String>,
    truth: Vec<String>,
    dare: Vec<String>,
    questions: Vec<String>,
    drawings: BTreeMap<String, Vec<Vec<usize>>>,
}
static BANK: LazyLock<Prompts> =
    LazyLock::new(|| serde_json::from_str(include_str!("prompts.json")).unwrap());
fn pick(a: &[String]) -> String {
    a[random(a.len())].clone()
}

#[derive(Serialize, Deserialize)]
struct Question {
    text: String,
    options: Vec<String>,
    answer: usize,
}

#[derive(Serialize, Deserialize)]
pub(super) struct Party {
    answers: Vec<Option<usize>>,
    questions: Vec<Question>,
    prompt: Option<String>,
    phase: String,
    words: Vec<String>,
    odd: usize,
    bots: Vec<usize>,
    clues: Vec<Option<String>>,
    ink: Vec<Vec<usize>>,
    inks: Vec<usize>,
}

impl Party {
    fn answer(&mut self, p: usize, v: usize) -> Result<bool> {
        if self.answers[p].is_some() {
            return Err("You already submitted. Wait for the other players.");
        }
        self.answers[p] = Some(v);
        Ok(self.answers.iter().all(Option::is_some))
    }
    fn undercover(&mut self, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        match (self.phase.as_str(), kind(m)) {
            ("secret", "ready") => {
                if self.answer(p, 0)? {
                    self.phase = "clue".into();
                    r.turn = 0
                }
            }
            ("clue", "clue") => {
                if self.bots.contains(&p) {
                    let w = &self.words[usize::from(p == self.odd)];
                    self.clues[p] = Some(if p % 2 == 1 {
                        format!("Starts with {}", w.chars().next().unwrap())
                    } else {
                        format!("{} letters", w.len())
                    });
                }
                r.turn += 1;
                if r.turn == r.n() as i64 {
                    r.turn = -1;
                    self.phase = "vote".into();
                    self.answers.fill(None)
                }
            }
            ("vote", "vote") => {
                let target = index(&m["target"], r.n())?;
                check(target != p)?;
                if self.answer(p, target)? {
                    for &v in self.answers.iter().flatten() {
                        r.scores[v] += 1
                    }
                    r.winner = Some(if leader(&r.scores) == self.odd as i64 {
                        -3
                    } else {
                        self.odd as i64
                    });
                }
            }
            _ => return Err(INVALID),
        }
        Ok(())
    }
    fn draw(&mut self, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        let painter = r.turn as usize;
        if p == painter {
            match kind(m) {
                "stroke" => {
                    let path = m["path"].as_array().ok_or(INVALID)?;
                    check(
                        self.ink.len() < 160
                            && (2..=240).contains(&path.len())
                            && path.len() % 2 == 0,
                    )?;
                    let points = path
                        .iter()
                        .map(|x| index(x, 601))
                        .collect::<Result<Vec<_>>>()?;
                    self.ink.push(points);
                    self.inks.push(index(&m["ink"], 6).unwrap_or(0));
                    return Ok(());
                }
                "undo" => {
                    self.ink.pop();
                    self.inks.pop();
                    return Ok(());
                }
                "clear" => {
                    self.ink.clear();
                    self.inks.clear();
                    return Ok(());
                }
                "skip" => {}
                _ => return Err(INVALID),
            }
        } else {
            if !m["guess"]
                .as_str()
                .is_some_and(|s| s.trim().eq_ignore_ascii_case(&self.words[painter]))
            {
                return Err("Try a different guess.");
            }
            r.scores[p] += 2;
            r.scores[painter] += 1;
        }
        r.note = Some(format!("Last drawing · {}", self.words[painter]));
        r.turn += 1;
        if r.turn == r.n() as i64 {
            r.score();
            r.turn = -1
        }
        self.ink.clear();
        self.inks.clear();
        Ok(())
    }
}

impl Play for Party {
    fn deal(id: &str, r: &mut Round, bots: &[usize]) -> Self {
        let n = r.n();
        let mut words = vec![];
        let mut questions = vec![];
        match id {
            "quiz" => {
                r.turn = -1;
                let mut lines = BANK.questions.clone();
                shuffle(&mut lines);
                for line in lines.iter().take(8) {
                    let mut parts = line.split('|');
                    let text = parts.next().unwrap().to_owned();
                    let mut options: Vec<_> = parts.map(str::to_owned).collect();
                    let correct = options[0].clone();
                    shuffle(&mut options);
                    let answer = options.iter().position(|v| v == &correct).unwrap();
                    questions.push(Question {
                        text,
                        options,
                        answer,
                    })
                }
            }
            "undercover" => {
                r.turn = -1;
                words = pick(&BANK.pairs).split('|').map(str::to_owned).collect();
                shuffle(&mut words)
            }
            "drawguess" => {
                words = BANK.sketch.clone();
                shuffle(&mut words);
                words.truncate(n);
                for &p in bots.iter().filter(|&&i| i < n) {
                    words[p] = BANK
                        .drawings
                        .keys()
                        .choose(&mut rand::thread_rng())
                        .unwrap()
                        .clone()
                }
            }
            _ => {}
        }
        Self {
            answers: vec![None; n],
            questions,
            prompt: None,
            phase: "secret".into(),
            words,
            odd: random(n),
            bots: bots.to_vec(),
            clues: vec![None; n],
            ink: vec![],
            inks: vec![],
        }
    }
    fn play(&mut self, id: &str, r: &mut Round, p: usize, m: &Value) -> Result<()> {
        match id {
            "undercover" => return self.undercover(r, p, m),
            "drawguess" => return self.draw(r, p, m),
            "quiz" => {
                let option = index(&m["option"], 4)?;
                if self.answer(p, option)? {
                    let q = &self.questions[r.step];
                    for (score, a) in r.scores.iter_mut().zip(&self.answers) {
                        *score += i64::from(*a == Some(q.answer))
                    }
                    r.note = Some(format!("Answer · {}", q.options[q.answer]));
                    self.answers.fill(None);
                    r.step += 1;
                    if r.step == self.questions.len() {
                        r.score()
                    }
                }
            }
            _ => match kind(m) {
                "pass" => {
                    self.prompt = None;
                    r.next(p);
                    r.step += 1;
                    if r.step == 2 * r.n() {
                        r.winner = Some(-4)
                    }
                }
                "truth" | "dare" if self.prompt.is_none() => {
                    self.prompt = Some(pick(if kind(m) == "truth" {
                        &BANK.truth
                    } else {
                        &BANK.dare
                    }))
                }
                _ => return Err(INVALID),
            },
        }
        Ok(())
    }
    fn view(&self, id: &str, r: &Round, p: usize) -> Value {
        let mut v = json!({"scores":r.scores,"ready":self.answers.iter().map(Option::is_some).collect::<Vec<_>>()});
        match id {
            "quiz" => {
                if let Some(q) = self.questions.get(r.step) {
                    v["q"] = json!(q.text);
                    v["options"] = json!(q.options)
                }
            }
            "undercover" => {
                v["phase"] = json!(self.phase);
                v["clues"] = json!(self.clues);
                if self.phase == "secret" {
                    v["word"] = json!(self.words[usize::from(p == self.odd)])
                }
                if r.winner.is_some() {
                    v["words"] = json!(self.words);
                    v["odd"] = json!(self.odd)
                }
            }
            "drawguess" => {
                v["ink"] = json!(self.ink);
                v["inks"] = json!(self.inks);
                if r.turn == p as i64 {
                    v["word"] = json!(self.words[p])
                }
            }
            _ => v["prompt"] = json!(self.prompt),
        }
        v
    }
    fn bot(&self, id: &str, r: &Round, p: usize) -> Option<Value> {
        Some(match id {
            "truth" => json!({"type":if self.prompt.is_some(){"pass"}else{"truth"}}),
            "drawguess" if r.turn != p as i64 => {
                // A bot guesses from the public vocabulary. As with a human
                // miss, only a correct guess produces a state transition.
                if self.ink.len() < 2 {
                    return None;
                }
                let guess = pick(&BANK.sketch);
                return (guess == self.words[r.turn as usize]).then(|| json!({"guess":guess}));
            }
            "drawguess" => {
                let lines = BANK.drawings.get(&self.words[p])?;
                if let Some(path) = lines.get(self.ink.len()) {
                    json!({"type":"stroke","path":path})
                } else if random(18) == 0 {
                    json!({"type":"skip"})
                } else {
                    return None;
                }
            }
            "undercover" if self.phase == "clue" => json!({"type":"clue"}),
            _ if self.answers[p].is_some() => return None,
            "quiz" => json!({"option":random(4)}),
            _ if self.phase == "vote" => {
                json!({"type":"vote","target":(p+1+random(r.n()-1))%r.n()})
            }
            _ => json!({"type":"ready"}),
        })
    }
}
