import { askFullscreen, screenButton } from "./fullscreen";
import { gameRoom, seatInfo } from "./room";
import "./room.css";
import { table } from "./table";
import { library, entry, seats, accent, bindLibrary } from "./library";

import "./style.css";
import "./catalog.css";
import QRCode from "qrcode";
import { avatar, icon, logo, matrix, poster } from "./art";

type Seat = { name: string; bot: boolean; online: boolean; avatar: number };
import {
  shift,
  settings,
  picker,
  flipside,
  type Face as Card,
  type Shift,
  type modes,
} from "./shift";
let calledAt = -1;
type Round = Shift & {
  hints?: [number, string][];
  complete?: boolean;
  phase:
    | "waiting"
    | "lobby"
    | "secret"
    | "clues"
    | "vote"
    | "result"
    | "cards"
    | "table"
    | "finished";
  game: Record<string, any>;
  word: string | null;
  turn: number;
  spy: number;
  ready: boolean[];
  voted: boolean[];
  caught: boolean;
  totals: number[];
  counts: number[];
  legal: boolean[];
  hand: Card[];
  top: Card;
  last: [number, string] | null;
  winner: number;
  reverse: boolean;
};
export type State = {
  now: number;
  mode: keyof typeof modes;
  match: number;
  elapsed: number;
  seq: number;
  code: string;
  you: number;
  seats: Seat[];
  game: string;
  round: Round;
};
const app = document.querySelector<HTMLElement>("#app")!;
const modal = document.querySelector("dialog")!;
const toast = document.querySelector<HTMLElement>("#toast")!;
const param = new URLSearchParams(location.search);
let code = param.get("room")?.toUpperCase() || "";
const key = () => "opengame-" + code;
function get(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function set(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}
let token = location.hash.slice(1) || get(key()) || "";
if (location.hash) {
  set(key(), token);
  history.replaceState(null, "", location.pathname + location.search);
}
let state: State | undefined,
  socket: WebSocket | undefined,
  retry = 0,
  toastId = 0;
let invites: string[] = [],
  url = "",
  qr = "",
  busy = false,
  revealed = false,
  sound = get("audio") !== "off";
let audio: AudioContext | undefined;
let dark = get("theme") !== "light";
function applyTheme(value: boolean) {
  dark = value;
  document.documentElement.classList.toggle("dark", dark);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#151514" : "#f6f5f0");
  const button = document.querySelector<HTMLButtonElement>(
    '[data-do="appearance"]',
  );
  if (button) {
    button.innerHTML = icon(dark ? "sun" : "moon");
    button.title = dark ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", button.title);
  }
}
applyTheme(dark);
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const title = (word: boolean) => (word ? "Secret Word" : "Flipshift");
const host = () => state?.you === 0;
const name = (i: number) => escape(state!.seats[i].name);
const btn = (id: string, label: string, cls = "", attrs = "") =>
  `<button type="button" data-do="${id}" class="${cls}" ${attrs}>${label}</button>`;
const circle = (id: string, key: string, label: string) =>
  btn(id, icon(key), "circle", `aria-label="${label}" title="${label}"`);
function notify(s: string) {
  toast.textContent = s;
  toast.classList.add("show");
  clearTimeout(toastId);
  toastId = window.setTimeout(() => toast.classList.remove("show"), 3000);
}
function tick(freq = 480) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      g = audio.createGain();
    o.connect(g);
    g.connect(audio.destination);
    o.frequency.value = freq;
    g.gain.value = 0.045;
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.11);
    o.start();
    o.stop(audio.currentTime + 0.12);
  } catch {}
}
function updateQR() {
  qr = "";
  if (!url) return;
  const from = url;
  QRCode.toString(url, {
    type: "svg",
    margin: 4,
    errorCorrectionLevel: "M",
  }).then((svg) => {
    if (from !== url) return;
    qr = svg;
    document.querySelectorAll(".qr").forEach((n) => (n.innerHTML = svg));
  });
}
function connect(who?: string) {
  clearTimeout(retry);
  const ws = (socket = new WebSocket("ws://" + location.host + "/ws"));
  ws.onopen = () =>
    ws.send(
      JSON.stringify({ room: code, token: token || undefined, name: who }),
    );
  ws.onmessage = (event) => {
    if (ws !== socket) return;
    const msg = JSON.parse(event.data);
    if (msg.denied || msg.replaced) {
      socket = undefined;
      ws.close();
      state = undefined;
      busy = false;
      modal.close();
      if (msg.denied) {
        set(key(), "");
        token = "";
        render(msg.denied);
      } else
        app.innerHTML =
          header() +
          `<section class="join glass"><h2>Seat open in another tab</h2>${btn("reload", "Resume here", "primary")}</section>`;
      return;
    }
    if (msg.error) {
      notify(msg.error);
      return;
    }
    const next: State = msg.state;
    if (state && next.seq < state.seq) return;
    if (!state || state.round.phase !== next.round.phase) {
      revealed = false;
      modal.close();
      if (state) tick(720);
    }
    if (state && next.round.turn === next.you && state.round.turn !== next.you)
      tick(830);
    const changeTable =
      (state?.round.phase === "lobby" && next.round.phase !== "lobby") ||
      (state?.round.phase !== "lobby" && next.round.phase === "lobby");
    if (
      next.game === "mafia" &&
      state?.round.game?.deadline &&
      next.round.game?.phase === "room" &&
      next.round.game.left === 0 &&
      !next.round.game.deadline
    ) {
      tick(700);
      setTimeout(() => tick(960), 190);
    }
    state = next;
    if (changeTable) window.scrollTo(0, 0);
    busy = false;
    token = msg.token;
    set(key(), token);
    invites = msg.invites;
    if (!invites.includes(url)) {
      url =
        invites.find((u) => u.startsWith(location.origin + "/")) ||
        invites.find((u) => new URL(u).origin === get("invite")) ||
        invites[0] ||
        "";
      updateQR();
    }
    render();
  };
  ws.onclose = () => {
    if (ws !== socket) return;
    busy = false;
    revealed = false;
    if (token) {
      busy = true;
      render();
      retry = window.setTimeout(() => connect(), 1400);
    } else render("Could not reach the host. Check your Wi-Fi.");
  };
}
function act(type: string, extra = {}) {
  if (socket?.readyState === WebSocket.OPEN && !busy)
    socket.send(JSON.stringify({ type, ...extra }));
  else notify("Reconnecting to the host…");
}
function header() {
  return `<header><div class="wrap top"><div class="brand">${logo}OpenGame</div><div class="tools"><span class="network"><i class="${busy ? "offline" : ""}"></i>${busy ? "Connecting…" : "Local network"}</span>${screenButton()}${circle("appearance", dark ? "sun" : "moon", dark ? "Switch to light mode" : "Switch to dark mode")}${circle("sound", sound ? "sound" : "mute", sound ? "Mute sound" : "Turn on sound")}${circle("settings", "settings", "Settings")}</div></div></header>`;
}
function join(error: string) {
  return `<section class="glass join"><div class="miniArt">${poster(true)}</div><h1>Join the game</h1>
 <form id="join"><label>Room code<input name="code" required maxlength="5" pattern="[A-Za-z2-9]{5}" value="${escape(code)}" autocomplete="off"></label><label>Your name<input name="player" required maxlength="18" autocomplete="nickname" placeholder="Enter your name"></label>
 ${error ? `<p role="alert">${escape(error)}</p>` : ""}
 <button class="primary" ${busy ? "disabled" : ""}>${busy ? "Connecting…" : "Join room"}${icon("arrow")}</button></form>
 <p>Use the same Wi-Fi or hotspot as the host.</p></section>`;
}
function players(s: State, lobby: boolean) {
  const r = s.round;
  const word = s.game === "word";
  const rows = s.seats
    .map((p, i) => {
      let info = p.bot ? "Bot" : i === 0 ? "Host" : "";
      if (i >= entry(s.game).max) info = "Waiting";
      else if (!p.online) info = "Away";
      else if (r.phase === "secret" && r.ready[i]) info = "Ready";
      else if (r.phase === "vote" && r.voted[i]) info = "Voted";
      else if (r.phase === "result" && word) info = r.totals[i] + " votes";
      else if (r.phase === "cards" || (r.phase === "result" && !word))
        info = r.out?.includes(i) ? "Out" : r.counts[i] + " left";
      else if (r.phase === "clues" && r.turn === i) info = "Clue";
      if (!lobby && i < entry(s.game).max && p.online)
        info = seatInfo(s, i) || info;
      return `<div class="seat ${r.turn === i && r.phase !== "result" ? "turn" : ""}">${avatar(p.avatar)}<div class="seatName">${name(i)} ${s.you === i ? "<small>(you)</small>" : ""}</div>
 ${info ? `<span class="badge">${info === "Host" ? icon("crown", 15) : ""}${info}</span>` : ""}
 ${lobby ? (s.you === i ? circle("edit", "edit", "Edit name") : host() ? circle("kick-" + i, "close", "Remove " + name(i)) : "") : ""}</div>`;
    })
    .join("");
  const empty = lobby ? Math.max(0, entry(s.game).min - s.seats.length) : 0;
  return `<aside class="glass"><div class="playerHead"><h2>Players</h2><span class="count">${Math.min(s.seats.length, entry(s.game).max)} <span>/ ${entry(s.game).max}</span></span></div>
 <div class="list">${rows}${Array.from({ length: empty }, () => `<div class="seat waiting"><span>${icon("person", 19)}</span>Open seat</div>`).join("")}</div>
 ${s.game !== "mafia" && lobby && host() && s.seats.length < entry(s.game).max ? btn("bot", icon("plus") + "Add bot", "addBot") : ""}
 ${lobby ? btn("invite", `${url ? `<span class="qr">${qr}</span>` : icon("wifi")}<span>${url ? "Scan to join" : "Network help"}<small>${url ? "Same Wi-Fi or hotspot" : "No LAN address found"}</small></span>${icon("expand", 17)}`, "scan") : ""}</aside>`;
}
const help = () => btn("help", icon("book") + "How to play", "soft");
function lobby(s: State) {
  const g = entry(s.game),
    min = g.min,
    need = min - s.seats.length,
    away = s.seats.slice(0, g.max).some((p) => !p.online),
    crowded = s.seats.length > g.max;
  const message = away
    ? "Reconnecting…"
    : crowded
      ? "First " + g.max + " seats play"
      : need > 0
        ? "Need " + need + " more player" + (need === 1 ? "" : "s")
        : host()
          ? "Ready to play"
          : "Waiting for host";
  return `<div class="heading"><h1>Game lobby</h1><div class="sharing">${btn("code", `<span class="codeLabel">Room code</span>${matrix(code)}${icon("copy", 17)}`, "code", 'aria-label="Copy room code ' + code + '"')}${btn("invite", icon("invite") + "Invite", "primary")}</div></div>
 <div class="layout catalog"><div class="shelf">${library(s.game, host(), s.seats.length)}</div>${players(s, true)}</div>
 <div class="bar glass dock">${s.game === "flip" ? settings(s) : ""}<div class="activeGame"><i style="background:${accent(s.game)}"></i>${g.title}</div>${help()}<span class="progress">${message}</span>
 ${host() ? btn("start", "Start game" + icon("arrow"), "primary", need > 0 || away ? "disabled" : "") : ""}</div>`;
}
function play(s: State) {
  const r = s.round,
    me = s.you,
    mine = me === r.turn,
    word = s.game === "word";
  let body = "";
  if (r.phase === "waiting") {
    body =
      "<h2>" +
      (r.complete ? "Round finished" : "You’re sitting this one out") +
      "</h2><p>Only the first " +
      entry(s.game).max +
      " seats play this game. Your seat is saved for the next game.</p>";
  } else if (r.phase === "table" || r.phase === "finished") {
    body = table(s, name, act, render);
  } else if (r.phase === "secret") {
    const ready = r.ready[me];
    body = `<h2>${ready ? "Waiting for the table" : "Your secret card"}</h2>
 ${
   ready
     ? `<p>${r.ready.filter(Boolean).length} of ${s.seats.length} players ready</p>`
     : btn(
         "reveal",
         revealed
           ? `<small>${r.word ? "Your word" : "No word"}</small><strong>${r.word || "Impostor"}</strong><small>Tap to hide</small>`
           : `<strong>?</strong>Tap to reveal`,
         "secret " + (revealed ? "" : "back"),
       ) +
       (revealed
         ? btn("ready", "Hide & ready " + icon("check"), "primary")
         : "<p>Keep your screen private.</p>")
 }`;
  } else if (r.phase === "clues") {
    body = `<p>Clue ${r.turn + 1} of ${s.seats.length}</p><h2>${mine ? "Your turn" : name(r.turn) + "’s turn"}</h2><p>${mine ? "Give one clue aloud without saying the secret word." : "Listen to the clue. Who is bluffing?"}</p>${mine ? btn("clue", "Clue given " + icon("arrow"), "primary") : ""}`;
  } else if (r.phase === "vote") {
    body = `<h2>${r.voted[me] ? "Vote locked in" : "Who is the impostor?"}</h2><p>${r.voted.filter(Boolean).length} of ${s.seats.length} votes in</p>${r.voted[me] ? "" : `<div class="votes">${s.seats.map((p, i) => (i === me ? "" : btn("vote-" + i, avatar(p.avatar) + name(i), "soft"))).join("")}</div>`}`;
  } else if (r.phase === "cards") {
    body = shift(s, name, calledAt === s.seq);
  } else {
    body = `<div class="miniArt">${poster(word)}</div><h2>${word ? (r.caught ? "Impostor caught!" : "Impostor escaped!") : name(r.winner) + " wins!"}</h2>
 <p>${word ? `${name(r.spy)} was the impostor. The word was <b>${r.word}</b>.` : r.out?.length === s.seats.length - 1 ? "Last player standing." : "Hand complete."}</p>
 ${host() ? btn("start", "Play again " + icon("arrow"), "primary") + btn("lobby", "Change game", "soft") : "Waiting for the host"}`;
  }
  if (s.game === "city" && r.phase !== "waiting")
    return `<div class="hcTitle"><h1>Harbor City <span>World Tour</span></h1><div class="sharing">${help()}${host() ? btn("exit", icon("back") + "Lobby", "soft") : ""}</div></div>${body}`;
  if (r.hints)
    body += r.hints
      .map(([j, t]) => `<p>${name(j)} · ${escape(t)}</p>`)
      .join("");
  return gameRoom(
    s,
    body,
    players(s, false),
    help() + (host() ? btn("exit", icon("back") + "Lobby", "soft") : ""),
  );
}
function render(error = "") {
  const focused = document.activeElement as HTMLInputElement | null;
  const focus = focused?.dataset.do;
  const old = focused?.id,
    value = focused?.value,
    pos = focused?.selectionStart;
  const scroll = document.querySelector(".filters")?.scrollLeft || 0;
  const listScroll = document.querySelector(".list")?.scrollTop || 0;
  app.innerHTML =
    header() +
    `<main class="wrap">${state ? (state.round.phase === "lobby" ? lobby(state) : play(state)) : join(error)}</main>`;
  const list = document.querySelector(".list");
  if (list) list.scrollTop = listScroll;
  const filters = document.querySelector(".filters");
  if (filters) filters.scrollLeft = scroll;
  if (old && value != null && !modal.open) {
    const field = document.getElementById(old) as HTMLInputElement | null;
    if (field) {
      field.value = value;
      field.focus({ preventScroll: true });
      if (pos != null) field.setSelectionRange(pos, pos);
    }
  }
  if (focus && !modal.open)
    app
      .querySelector<HTMLButtonElement>(`[data-do="${CSS.escape(focus)}"]`)
      ?.focus({ preventScroll: true });
}
function dialog(title: string, body: string) {
  modal.innerHTML = `<div class="dialogTop"><h2>${title}</h2>${circle("close", "close", "Close")}</div>${body}`;
  if (!modal.open) modal.showModal();
}
function invite() {
  dialog(
    "Invite players",
    `${
      url
        ? `<div class="qr">${qr}</div><div class="bigcode">${matrix(code)}</div><p>Scan on the same Wi-Fi or hotspot.</p>
 ${invites.length > 1 ? `<label>Host address<select id="address">${invites.map((u) => `<option ${u === url ? "selected" : ""} value="${u}">${new URL(u).host}</option>`).join("")}</select></label>` : ""}
 <input aria-label="Invite link" readonly value="${url}">${btn("copy", icon("link") + "Copy link", "primary wide")}`
        : "<p>Connect to Wi-Fi or enable a hotspot, then restart the host.</p>"
    }
 <details><summary>Can’t connect?</summary><p>Check that both devices use the same network and that the address matches the host’s Wi-Fi or hotspot. Allow the host through the private network firewall. If guest Wi-Fi blocks devices from talking, switch to a personal hotspot and restart the host.</p></details>`,
  );
}
async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = document.createElement("textarea");
    field.value = value;
    (modal.open ? modal : document.body).append(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    if (!ok) {
      dialog("Copy manually", `<input readonly value="${value}">`);
      modal.querySelector("input")!.select();
      return;
    }
  }
  if (modal.open) modal.close();
  notify("Copied to clipboard");
}
document.addEventListener("change", (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.id === "address") {
    url = el.value;
    set("invite", new URL(url).origin);
    updateQR();
    render();
    invite();
  }
  if (el.id === "theme") {
    set("theme", el.value);
    applyTheme(el.value === "dark");
  }
});
document.addEventListener("click", (e) => {
  const target = (e.target as Element).closest("button");
  if (!target?.dataset.do) return;
  const [id, ...args] = target.dataset.do.split("-");
  const arg = args.join("-");
  if (id !== "sound") tick();
  switch (id) {
    case "appearance":
      applyTheme(!dark);
      set("theme", dark ? "dark" : "light");
      break;
    case "sound":
      sound = !sound;
      set("audio", sound ? "on" : "off");
      tick();
      target.innerHTML = icon(sound ? "sound" : "mute");
      target.title = sound ? "Mute sound" : "Turn on sound";
      target.setAttribute("aria-label", target.title);
      break;
    case "settings":
      dialog(
        "Settings",
        `<label>Appearance<select id="theme"><option value="light">Light</option><option value="dark" ${dark ? "selected" : ""}>Dark</option></select></label><p>OpenGame runs on your local network. Keep the host awake and this window open during play.</p>`,
      );
      break;
    case "close":
      modal.close();
      break;
    case "reload":
      location.reload();
      break;
    case "invite":
      invite();
      break;
    case "code":
      copy(code);
      break;
    case "copy":
      copy(url);
      break;
    case "edit":
      dialog(
        "Your name",
        `<form id="rename"><input name="player" aria-label="Name" required maxlength="18" value="${name(state!.you)}"><button class="primary">Save name</button></form>`,
      );
      modal.querySelector("input")!.select();
      break;
    case "help": {
      const g = entry(state!.game);
      dialog(
        g.title,
        "<p>" +
          seats(g) +
          " · " +
          g.time +
          " min</p><p>" +
          g.help.split("|").join("</p><p>") +
          "</p>",
      );
      break;
    }
    case "game":
      act("select", { game: arg });
      break;
    case "word":
    case "flip":
      act("select", { game: id });
      break;
    case "kick":
      dialog(
        "Remove " + name(+arg) + "?",
        btn("remove-" + arg, "Remove player", "primary"),
      );
      break;
    case "remove":
      modal.close();
      act("kick", { target: +arg });
      break;
    case "exit":
      if (state?.round.phase === "result" || state?.round.phase === "finished")
        act("lobby");
      else
        dialog(
          "End this round?",
          `<p>Everyone will return to the lobby with the same seats.</p>${btn("lobby", "End round", "primary")}`,
        );
      break;
    case "reveal":
      revealed = !revealed;
      render();
      break;
    case "vote":
      act("vote", { target: +arg });
      break;
    case "mode":
      act("mode", { mode: arg });
      break;
    case "peek":
      if (state) dialog("Other side", flipside(state));
      break;
    case "announce":
      calledAt = calledAt === state?.seq ? -1 : state!.seq;
      render();
      break;
    case "paint":
      modal.close();
      act("play", {
        card: +args[0],
        color: +args[1],
        call: calledAt === state?.seq,
      });
      break;
    case "play":
      {
        const r = state!.round,
          f = r.hand[+arg];
        if ((f.rank === 15 ? r.backs[+arg] : f)?.suit === 4)
          dialog("Choose a color", picker(+arg));
        else act("play", { card: +arg, call: calledAt === state?.seq });
      }
      break;
    default:
      modal.close();
      act(id);
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const data = new FormData(form),
    player = String(data.get("player")).trim();
  if (!player) {
    (form.elements.namedItem("player") as HTMLInputElement).focus();
    return;
  }
  if (form.id === "join") {
    code = String(data.get("code")).toUpperCase();
    history.replaceState(null, "", "/?room=" + code);
    token = get(key()) || "";
    busy = true;
    render();
    connect(player);
  } else {
    modal.close();
    act("rename", { name: player });
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && revealed) {
    revealed = false;
    render();
  }
  if (!document.hidden && token && socket?.readyState === WebSocket.CLOSED)
    connect();
});
bindLibrary(() => {
  if (state?.round.phase === "lobby") render();
});
askFullscreen(notify);
busy = !!token;
render();
if (token) connect();
