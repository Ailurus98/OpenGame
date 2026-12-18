use super::*;

fn four() -> Snapshot {
    let mut r = Snapshot::new();
    for n in ["Sam", "Jo", "Lee"] {
        r.join(&r.code.clone(), n.into()).unwrap();
    }
    for (i, s) in r.seats.iter_mut().enumerate() {
        s.connection = Some(i as u64 + 1);
    }
    r
}

#[test]
fn role_secrecy_turns_and_tie() {
    let mut r = four();
    assert!(r.act(1, Action::Start).is_err());
    r.act(0, Action::Start).unwrap();
    let views: Vec<_> = (0..4).map(|i| r.view(i)).collect();
    let words: Vec<_> = views
        .iter()
        .filter_map(|v| v["round"]["word"].as_str())
        .collect();
    assert_eq!(words.len(), 3);
    assert!(words.iter().all(|s| s == &words[0]));
    for (i, v) in views.iter().enumerate() {
        assert!(v["round"].get("spy").is_none());
        assert!(!v.to_string().contains(&r.seats[i].token));
        r.act(i, Action::Ready).unwrap();
    }
    assert!(r.act(1, Action::Clue).is_err());
    for i in 0..4 {
        r.act(i, Action::Clue).unwrap();
    }
    assert!(r.act(0, Action::Vote { target: 0 }).is_err());
    for i in 0..4 {
        assert!(r.view(i)["round"].get("totals").is_none());
        r.act(
            i,
            Action::Vote {
                target: (i + 1) % 4,
            },
        )
        .unwrap();
        assert!(r.act(i, Action::Vote { target: 1 }).is_err());
    }
    assert_eq!(r.view(0)["round"]["caught"], false);
    r.act(0, Action::Start).unwrap();
    assert_eq!(r.view(0)["round"]["phase"], "secret");
}

#[test]
fn majority_catches_spy() {
    let mut r = four();
    r.act(0, Action::Start).unwrap();
    let spy = (0..4)
        .find(|&i| r.view(i)["round"]["word"].is_null())
        .unwrap();
    for i in 0..4 {
        r.act(i, Action::Ready).unwrap();
    }
    for i in 0..4 {
        r.act(i, Action::Clue).unwrap();
    }
    for i in 0..4 {
        r.act(
            i,
            Action::Vote {
                target: if i == spy { (i + 1) % 4 } else { spy },
            },
        )
        .unwrap();
    }
    assert_eq!(r.view(1)["round"]["caught"], true);
}

#[test]
fn switches_reconnect_and_private_hands() {
    let mut r = four();
    let token = r.seats[2].token.clone();
    r.act(0, Action::Start).unwrap();
    assert!(r.act(0, Action::Select { game: Game::Flip }).is_err());
    r.act(0, Action::Lobby).unwrap();
    r.act(0, Action::Select { game: Game::Flip }).unwrap();
    r.act(0, Action::Start).unwrap();
    assert!(r.act(1, Action::Draw).is_err());
    assert!(r
        .act(
            0,
            Action::Play {
                card: 99,
                color: None,
                call: false
            }
        )
        .is_err());
    let saved = serde_json::to_string(&r).unwrap();
    let mut r: Snapshot = serde_json::from_str(&saved).unwrap();
    assert_eq!(r.seat(&token), Some(2));
    assert_eq!(r.seat("unknown"), None);
    assert_eq!(r.seats[2].name, "Jo");
    assert!(!r.seats[2].online());
    for i in 0..4 {
        let v = r.view(i);
        assert_eq!(
            v["round"]["hand"],
            serde_json::from_str::<Value>(&saved).unwrap()["round"]["Flip"]["hands"][i]
        );
        assert!(v["round"].get("hands").is_none() && v["round"].get("draw").is_none());
        assert!(v["round"].get("word").is_none());
    }
    for _ in 0..2000 {
        let view = r.view(0);
        if view["round"]["phase"] == "result" {
            return;
        }
        let i = view["round"]["turn"].as_u64().unwrap() as usize;
        let v = r.view(i);
        let card = v["round"]["legal"]
            .as_array()
            .unwrap()
            .iter()
            .position(|x| x == true);
        let action = card.map_or(Action::Draw, |card| Action::Play {
            card,
            color: Some(0),
            call: true,
        });
        r.act(i, action).unwrap();
    }
    panic!("Round failed to finish")
}

#[test]
fn bots_require_host() {
    let mut r = four();
    assert!(r.act(1, Action::Bot).is_err());
    r.act(0, Action::Select { game: Game::Flip }).unwrap();
    assert!(r.act(1, Action::Bot).is_err());
    r.act(0, Action::Bot).unwrap();
    assert!(r.act(1, Action::Bot).is_err());
    let code = r.code.clone();
    let later = r.join(&code, "Nico".into()).unwrap();
    r.act(0, Action::Select { game: Game::Word }).unwrap();
    assert_eq!(r.seat(&later), Some(4));
    assert!(!r.seats.iter().any(|s| s.bot));
    assert!(r.join("BAD", "Pat".into()).is_err());
    assert!(r.join(&code, "nico".into()).is_err());
}
#[test]
fn extra_seats_wait_privately_then_rejoin() {
    let mut r = four();
    let token = r.seats[3].token.clone();
    r.act(
        0,
        Action::Select {
            game: Game::Extra("fleet".into()),
        },
    )
    .unwrap();
    r.act(0, Action::Start).unwrap();
    let v = r.view(3);
    assert_eq!(v["round"]["phase"], "waiting");
    assert!(v["round"].get("game").is_none());
    assert!(r
        .act(
            3,
            Action::Move {
                data: json!({"cell":1})
            }
        )
        .is_err());
    r.act(0, Action::Lobby).unwrap();
    r.act(0, Action::Select { game: Game::Word }).unwrap();
    r.act(0, Action::Start).unwrap();
    assert_eq!(r.seat(&token), Some(3));
    assert_eq!(r.view(3)["round"]["phase"], "secret");
}

#[test]
fn bot_tables_start_and_move() {
    for g in serde_json::from_str::<Value>(include_str!("../catalog.json"))
        .unwrap()
        .as_array()
        .unwrap()
    {
        let id = g["id"].as_str().unwrap();
        let mut r = four();
        r.seats.truncate(1);
        r.act(
            0,
            Action::Select {
                game: Game::from(id.to_string()),
            },
        )
        .unwrap();
        if id == "mafia" {
            assert!(r.act(0, Action::Bot).is_err());
            continue;
        }
        let n = g["min"].as_u64().unwrap().max(2) as usize;
        for _ in 1..n {
            r.act(0, Action::Bot).unwrap();
        }
        r.seats[0].bot = true;
        r.act(0, Action::Start).unwrap();

        let (p, m) = r
            .bot_turn()
            .unwrap_or_else(|| panic!("No opening bot move for {id}"));
        r.act(p, m).unwrap_or_else(|e| panic!("{id}: {e}"));
    }
}
#[test]
fn six_seat_property_game() {
    let mut r = four();
    r.seats.truncate(1);
    r.act(
        0,
        Action::Select {
            game: Game::Extra("city".into()),
        },
    )
    .unwrap();
    for _ in 1..6 {
        r.act(0, Action::Bot).unwrap();
    }
    assert!(r.act(0, Action::Bot).is_err());
    r.act(0, Action::Start).unwrap();
    r.seats[0].bot = true;
    for _ in 0..5000 {
        if r.finished() {
            return;
        }
        let (p, m) = r.bot_turn().unwrap();
        r.act(p, m).unwrap();
    }
    panic!("game did not end");
}
