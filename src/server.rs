use super::*;
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    http::{HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use std::{
    net::{Ipv4Addr, UdpSocket},
    sync::Arc,
    time::Duration,
};
use tokio::sync::{watch, Mutex};

static ASSETS: include_dir::Dir = include_dir::include_dir!("$CARGO_MANIFEST_DIR/dist");

fn addresses() -> Vec<Ipv4Addr> {
    // UDP connect selects the default route without sending a packet.
    let preferred = UdpSocket::bind("0.0.0.0:0")
        .and_then(|socket| {
            socket.connect("192.0.2.1:9")?;
            socket.local_addr()
        })
        .ok()
        .map(|s| s.ip());
    let mut ips = if_addrs::get_if_addrs()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|a| match a.ip() {
            std::net::IpAddr::V4(v) if v.is_private() => Some(v),
            _ => None,
        })
        .collect::<Vec<_>>();
    if let Some(std::net::IpAddr::V4(ip)) = preferred {
        if ip.is_private() {
            ips.push(ip);
        }
    }
    ips.sort();
    ips.dedup();
    ips.sort_by_key(|&i| Some(std::net::IpAddr::V4(i)) != preferred);
    ips
}

struct Server {
    room: Mutex<Snapshot>,
    changed: watch::Sender<u64>,
    invites: Vec<String>,
    relay: Option<Value>,
}

fn relay_config() -> Option<Value> {
    let url = std::env::var("OPENGAME_TURN_URL").ok()?;
    if !(url.starts_with("turn:") || url.starts_with("turns:")) {
        return None;
    }
    let username = std::env::var("OPENGAME_TURN_USERNAME").ok()?;
    let credential = std::env::var("OPENGAME_TURN_PASSWORD").ok()?;
    Some(json!({"urls":url,"username":username,"credential":credential}))
}

pub async fn launch(port: u16) -> std::io::Result<String> {
    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    let port = listener.local_addr()?.port();
    let room = Snapshot::new();
    let url = format!(
        "http://127.0.0.1:{port}/?room={}#{}",
        room.code, room.seats[0].token
    );
    let invites = addresses()
        .into_iter()
        .map(|ip| format!("http://{ip}:{port}/?room={}", room.code))
        .collect();
    let state = Arc::new(Server {
        room: Mutex::new(room),
        changed: watch::channel(0).0,
        invites,
        relay: relay_config(),
    });
    let clock = state.clone();
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_millis(30));
        tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            tick.tick().await;
            let mut room = clock.room.lock().await;
            if let Round::Table(t) = &mut room.round {
                if t.tick() {
                    if t.done {
                        room.ended = table::now();
                    }
                    room.seq += 1;
                    clock.changed.send_replace(room.seq);
                }
            }
        }
    });
    let bot = state.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_millis(650)).await;
            let mut r = bot.room.lock().await;
            if let Some((i, a)) = r.bot_turn() {
                if r.act(i, a).is_ok() {
                    bot.changed.send_replace(r.seq);
                }
            }
        }
    });
    let app = Router::new()
        .route("/ws", get(upgrade))
        .fallback(get(asset))
        .with_state(state);
    tokio::spawn(async move {
        if let Err(e) = axum::serve(listener, app).await {
            eprintln!("{e}")
        }
    });
    Ok(url)
}
async fn asset(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let Some(file) = ASSETS.get_file(if path.is_empty() { "index.html" } else { path }) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if path == "OpenGame-Join.html" {
        return (
            [
                ("content-type", "application/octet-stream"),
                (
                    "content-disposition",
                    "attachment; filename=OpenGame-Join.html",
                ),
            ],
            file.contents(),
        )
            .into_response();
    }
    let mime = mime_guess::from_path(file.path())
        .first_or_octet_stream()
        .to_string();
    ([("content-type",mime.as_str()),("cache-control","no-store"),("referrer-policy","no-referrer"),
        ("content-security-policy","default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss://0.peerjs.com; frame-ancestors 'none'; base-uri 'none'")],file.contents()).into_response()
}
async fn upgrade(
    ws: WebSocketUpgrade,
    State(state): State<Arc<Server>>,
    headers: HeaderMap,
) -> Response {
    let host = headers
        .get("host")
        .and_then(|h| h.to_str().ok())
        .unwrap_or_default();
    if host.parse::<std::net::SocketAddrV4>().is_err()
        || headers
            .get("origin")
            .is_none_or(|o| *o != format!("http://{host}"))
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    ws.max_message_size(4096)
        .max_frame_size(4096)
        .on_upgrade(|socket| session(socket, state))
}
#[derive(Deserialize)]
struct Hello {
    #[serde(default)]
    online: bool,
    token: Option<String>,
    room: String,
    game: Option<Game>,
    name: Option<String>,
}

async fn send(ws: &mut WebSocket, v: Value) -> bool {
    matches!(
        tokio::time::timeout(
            Duration::from_secs(5),
            ws.send(Message::Text(v.to_string().into()))
        )
        .await,
        Ok(Ok(()))
    )
}

fn connected_seat(room: &Snapshot, token: &str, id: u64) -> std::result::Result<usize, Value> {
    match room.seat(token) {
        Some(i) if room.seats[i].connection == Some(id) => Ok(i),
        Some(_) => Err(json!({"replaced":true})),
        None => Err(json!({"denied":"The host removed you from the room."})),
    }
}

async fn session(mut ws: WebSocket, state: Arc<Server>) {
    let Ok(Some(Ok(Message::Text(raw)))) =
        tokio::time::timeout(Duration::from_secs(10), ws.recv()).await
    else {
        return;
    };
    let Ok(hello) = serde_json::from_str::<Hello>(&raw) else {
        return;
    };
    let mut updates = state.changed.subscribe();
    let mut room = state.room.lock().await;
    let stale = hello.game.as_ref().is_some_and(|g| g != &room.game);
    let result = if stale {
        Err("The host changed games. Scan the new QR code.")
    } else {
        match hello.token {
            Some(t)
                if hello.room == room.code
                    && room.seat(&t).is_some_and(|i| !hello.online || i != 0) =>
            {
                Ok(t)
            }
            Some(_) => Err("Seat expired. Join again."),
            None if hello.game.is_some() => room.join_game(&hello.room),
            None => room.join(&hello.room, hello.name.unwrap_or_default()),
        }
    };
    let token = match result {
        Ok(t) => t,
        Err(e) => {
            drop(room);
            send(&mut ws, json!({"denied":e,"stale":stale})).await;
            return;
        }
    };
    let idx = room.seat(&token).unwrap();
    room.seq += 1;
    let id = room.seq;
    room.seats[idx].connection = Some(id);
    state.changed.send_replace(room.seq);
    drop(room);

    let mut pulse = tokio::time::interval(Duration::from_secs(10));
    let mut alive = tokio::time::Instant::now();
    let invites = if hello.online {
        &[][..]
    } else {
        &state.invites[..]
    };
    let mut relay = state.relay.as_ref().filter(|_| idx == 0 && !hello.online);
    loop {
        tokio::select! {
            _=updates.changed()=>{
                let room=state.room.lock().await;
                let i = match connected_seat(&room, &token, id) {
                    Ok(i) => i,
                    Err(message) => {
                        drop(room);
                        send(&mut ws, message).await;
                        break;
                    }
                };
                let mut msg = json!({"token":token,"invites":invites});
                msg["state"] = room.view(i);
                if let Some(config) = relay.take() {
                    msg["relay"] = config.clone();
                }
                drop(room);
                if !send(&mut ws,msg).await {break}
            }
            data=ws.recv()=>{
                let raw=match data{
                    Some(Ok(Message::Text(t)))=>t,
                    Some(Ok(Message::Pong(_)))=>{alive=tokio::time::Instant::now();continue}
                    Some(Ok(Message::Ping(_)))=>continue,
                    _=>break
                };
                let mut room=state.room.lock().await;
                let i = match connected_seat(&room, &token, id) {
                    Ok(i) => i,
                    Err(message) => {
                        drop(room);
                        send(&mut ws, message).await;
                        break;
                    }
                };
                let result=serde_json::from_str::<Action>(&raw).map_err(|_|"Unknown action.").and_then(|a|room.act(i,a));
                let seq=room.seq;
                drop(room);
                if let Err(e)=result{
                    if !send(&mut ws,json!({"error":e})).await{break}
                }else{
                    state.changed.send_replace(seq);
                }
            }
            _=pulse.tick()=>{
                if alive.elapsed()>Duration::from_secs(32) || ws.send(Message::Ping(Default::default())).await.is_err(){break}
            }
        }
    }
    let mut room = state.room.lock().await;
    if let Some(i) = room
        .seat(&token)
        .filter(|&i| room.seats[i].connection == Some(id))
    {
        room.seats[i].connection = None;
        room.seq += 1;
        state.changed.send_replace(room.seq);
    }
}
