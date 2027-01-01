use super::*;

fn table(id: &str, n: usize) -> Table {
    let t = Table::deal(id.into(), n).unwrap();
    assert!(t.native.is_some(), "{id} used QuickJS");
    t
}

fn act(t: &mut Table, p: usize, m: Value) {
    t.play(p, Action::Move { data: m }).unwrap()
}

fn reject(t: &mut Table, p: usize, m: Value) {
    let before = serde_json::to_vec(t).unwrap();
    assert!(
        t.play(p, Action::Move { data: m }).is_err(),
        "{} accepted invalid move",
        t.id
    );
    assert_eq!(
        before,
        serde_json::to_vec(t).unwrap(),
        "{} mutated on rejection",
        t.id
    );
}

#[test]
fn catalog_routes_and_private_projections() {
    let mut count = 0;
    for entry in CATALOG.iter().skip(2) {
        let id = &entry.id;
        let mut t = Table::deal(id.clone(), entry.max).unwrap();
        if t.native.is_none() {
            continue;
        }
        count += 1;
        assert!(t.data.is_null() && t.views.is_empty());
        for p in 0..entry.max {
            let v = t.projection(p);
            for key in [
                "hands",
                "deck",
                "solution",
                "mines",
                "answers",
                "ballots",
                "words",
                "wire",
                "bomb",
                "yards",
                "questions",
                "roles",
                "picks",
                "games",
            ] {
                assert!(v.get(key).is_none(), "{id} exposes {key}")
            }
        }
        assert!(t.view(entry.max).get("game").is_none());
        for m in [
            json!(null),
            json!([]),
            json!({
                "type": "bad",
                "cell": -1,
                "row": 0.5,
                "col": -2,
                "target": 99999,
                "card": u64::MAX,
                "stack": 100,
                "option": -1
            }),
        ] {
            reject(&mut t, 0, m)
        }
    }
    assert_eq!(count, 30);
}

#[test]
fn native_bot_rounds_resume_and_finish() {
    for g in CATALOG.iter().skip(2) {
        if g.id == "mafia" {
            continue;
        }
        let n = g.min.max(2);
        let seats: Vec<_> = (0..n).collect();
        let mut t = Table::with_bots(g.id.clone(), n, seats.clone()).unwrap();
        if t.native.is_none() {
            continue;
        }
        for k in 0..4000 {
            if t.done {
                break;
            }
            if k == 1 {
                let saved = serde_json::to_vec(&t).unwrap();
                let resumed: Table = serde_json::from_slice(&saved).unwrap();
                for p in 0..n {
                    assert_eq!(t.view(p), resumed.view(p), "{}", g.id)
                }
                t = resumed;
            }
            if matches!(g.id.as_str(), "snakebattle" | "orbit") && k % 2 == 1 {
                t.advance("tick", 0, Value::Null).unwrap();
                continue;
            }
            if let Some((p, a)) = t.bot(seats.clone()) {
                t.play(p, a)
                    .unwrap_or_else(|e| panic!("{} bot {p} step {k}: {e}", g.id))
            } else if g.id != "drawguess" {
                panic!("{} stuck at {k}", g.id)
            }
        }
        assert!(t.done, "{} timed out", g.id)
    }
}

#[test]
fn hidden_choices_are_committed_once() {
    let mut t = table("signal100", 3);
    act(&mut t, 0, json!({"type":"lock","round":1,"value":70}));
    assert_eq!(t.projection(0)["mine"], 70);
    assert!(t.projection(1)["mine"].is_null());
    reject(&mut t, 0, json!({"type":"lock","round":1,"value":5}));
    for p in 1..3 {
        act(&mut t, p, json!({"type":"lock","round":1,"value":10}))
    }
    assert_eq!(t.projection(2)["last"]["picks"], json!([70, 10, 10]));
    reject(&mut t, 1, json!({"type":"lock","round":1,"value":0}));
    let mut t = table("mafia", 5);
    act(&mut t, 0, json!({"type":"deal","mafia":1,"moderator":true}));
    assert_eq!(t.projection(0)["roster"].as_array().unwrap().len(), 5);
    assert!(t.projection(1).get("roster").is_none());
    act(&mut t, 0, json!({"type":"open"}));
    reject(&mut t, 1, json!({"type":"vote","ballot":1,"target":0}));
    act(&mut t, 1, json!({"type":"vote","ballot":1,"target":2}));
    let v = t.projection(2);
    assert!(v["tally"].is_null() && v.get("ballots").is_none());
    act(&mut t, 0, json!({"type":"close"}));
    assert_eq!(t.projection(2)["tally"], json!([0, 0, 1, 0, 0, 0]));
}
#[test]
fn private_boards_and_drawings() {
    let mut t = table("minesweeper", 2);
    let start = t.projection(1)["board"].clone();
    act(&mut t, 0, json!({"action":"reveal","row":4,"col":4}));
    let v = t.projection(0);
    assert_eq!(v["board"][4][4]["adjacent"], 0);
    assert_eq!(t.projection(1)["board"], start);
    let mut t = table("sudoku", 2);
    act(&mut t, 1, json!({"type":"hint"}));
    assert_eq!(t.projection(1)["doneCount"], 1);
    assert_eq!(t.projection(0)["doneCount"], 0);
    let mut t = table("drawguess", 3);
    let answer = t.projection(0)["word"].clone();
    assert!(answer.is_string() && t.projection(2).get("word").is_none());
    reject(&mut t, 0, json!({"type":"stroke","path":[0,1,600,601]}));
    act(&mut t, 1, json!({"guess":answer}));
    assert_eq!(t.projection(1)["scores"], json!([1, 2, 0]));
    assert!(t.projection(0).get("word").is_none());
}

#[test]
fn fleet_hides_enemy_and_private_scans() {
    let mut t = table("fleet", 2);
    for p in 0..2 {
        act(&mut t, p, json!({"type":"ready"}))
    }
    act(&mut t, 0, json!({"type":"scan","cell":26}));
    assert_eq!(t.projection(0)["scans"].as_array().unwrap().len(), 1);
    let v = t.projection(1);
    assert_eq!(v["scans"], json!([]));
    assert!(v["contacts"].as_array().unwrap().iter().all(Value::is_null));
    reject(&mut t, 0, json!({"type":"fire","cell":0}));
}
#[test]
fn rejects_duplicate_tiles_and_illegal_board_moves() {
    let mut t = table("runs", 2);
    reject(&mut t, 0, json!({"type":"lay","cards":[0,0,1]}));
    let mut t = table("reversi", 2);
    reject(&mut t, 0, json!({"pass":true}));
    act(&mut t, 0, json!({"row":2,"col":3}));
    assert_eq!(t.projection(1)["scores"], json!([4, 1]));
    let mut t = table("go9", 2);
    for (p, y, x) in [(0, 0, 1), (1, 0, 0), (0, 1, 0)] {
        act(&mut t, p, json!({"row":y,"col":x}))
    }
    assert_eq!(t.projection(1)["captures"], json!([1, 0]));
    reject(&mut t, 1, json!({"row":0,"col":0}));
}
