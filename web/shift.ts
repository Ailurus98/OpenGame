import type { State } from "./main";
import "./shift.css";
export type Face = { rank: number; suit: number };
export type Shift = {
  night: boolean;
  drawn: boolean;
  stock: number;
  backs: Face[];
  out: number[];
  color: number;
  pending: number;
  vulnerable: number | null;
  history: [number, string][];
};
export const modes = {
  classic: "Classic",
  eclipse: "Eclipse",
  overdrive: "Overdrive",
};
const tips = {
  classic:
    "Match a color or symbol. Wild changes color. +2 and wild +3 make the next seat draw and lose a turn. Reverse skips in a duel.",
  eclipse:
    "Flip turns every card over. Day has +2 and Skip. Night has +4 and Encore for an extra turn. The revealed face sets the next match without triggering its effect.",
  overdrive:
    "Stack equal or larger penalties, cancel with Shield, or draw the stack. Sweep clears your cards of its color. Normal draws continue to a match. At 18 cards you’re out.",
};
const labels = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "Skip",
  "Reverse",
  "+2",
  "Wild",
  "+3",
  "Flip",
  "Encore",
  "+4",
  "+6",
  "Shield",
  "Sweep",
];
const glyphs = ["⊘", "⇄", "+2", "✦", "+3", "◐", "↻", "+4", "+6", "⬡", "≋"];
const colors = ["Coral", "Gold", "Mint", "Sky", "Wild"];
const shapes = ["●", "◆", "▲", "■", "✦"];
const button = (key: string, label: string, cls: string, disabled = false) =>
  `<button type="button" data-do="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
export function settings(s: State) {
  return `<div class="shiftPicker">${Object.entries(modes)
    .map(([k, v]) =>
      button("mode-" + k, v, k === s.mode ? "picked" : "", s.you !== 0),
    )
    .join("")}</div>`;
}
function face(c: Face) {
  return `<span class="fxCard fc${c.suit}" title="${colors[c.suit]} · ${labels[c.rank]}"><small>${shapes[c.suit]} ${c.rank < 10 ? c.rank : ""}</small><strong>${glyphs[c.rank - 10] ?? c.rank}</strong><em>${c.rank < 10 ? colors[c.suit] : labels[c.rank]}</em></span>`;
}
export function picker(i: number) {
  return `<div class="wildPick">${colors
    .slice(0, 4)
    .map((v, j) =>
      button("paint-" + i + "-" + j, shapes[j] + " " + v, "fc" + j),
    )
    .join("")}</div>`;
}
export function flipside(s: State) {
  return (
    '<p>These are the same cards in the same order.</p><div class="hand fxHand">' +
    s.round.backs.map(face).join("") +
    "</div>"
  );
}
export function shift(s: State, name: (i: number) => string, called: boolean) {
  const r = s.round,
    mine = s.you === r.turn,
    out = r.out.includes(s.you),
    danger = r.pending > 0,
    mode = s.mode;
  const note = out
    ? "You’re out. Watch the remaining players."
    : !mine
      ? name(r.turn) + "’s turn"
      : danger
        ? "Stack +" +
          labels[r.top.rank].slice(1) +
          " or higher, shield or draw " +
          r.pending
        : r.drawn
          ? "Play the new card or keep it"
          : r.legal.some(Boolean)
            ? "Play a highlighted card or draw"
            : mode === "overdrive"
              ? "Draw until you match"
              : "Draw a card";
  const amount = danger
    ? "+" + r.pending
    : mode === "overdrive"
      ? "Draw ↻"
      : "Draw";
  const canCall =
    mine &&
    (r.hand.length === 2 ||
      r.hand.some(
        (f, i) =>
          r.legal[i] &&
          f.rank === 20 &&
          r.hand.filter((a) => a.suit !== f.suit).length === 1,
      ));
  return `<section class="shift ${r.night ? "night" : mode}">
 <div class="fxMeta"><b>${modes[mode]}${mode === "eclipse" ? (r.night ? " · Night" : " · Day") : ""}</b><span>${r.reverse ? "↶ Counterclockwise" : "↷ Clockwise"}</span></div>
 <div class="fxSeats">${r.counts.map((n, i) => `<span class="${r.turn === i ? "on" : ""}">${i === s.you ? "You" : name(i)} <b>${r.out.includes(i) ? "Out" : n === 1 ? (r.vulnerable === i ? "1 !" : "Last!") : n}</b></span>`).join("")}</div>
 <div class="fxCenter">${button("draw", `<span>${amount}</span><small>${r.stock} left</small>`, "fxDeck", !mine || r.drawn)}
 <div class="fxColor fc${r.color}">${shapes[r.color]} ${colors[r.color]}</div>${face(r.top)}</div>
 <h3 aria-live="polite">${mine ? "Your turn" : "Table"} · ${note}</h3>
 <div class="fxBtns">${mine && r.drawn ? button("pass", "Keep card", "primary") : ""}${mode === "eclipse" ? button("peek", r.night ? "See day faces" : "See night faces", "soft") : ""}${canCall ? button("announce", called ? "Last! ✓" : "Call last! ", called ? "primary" : "soft") : ""}${!out && r.vulnerable != null && r.vulnerable !== s.you ? button("catch", "Catch " + name(r.vulnerable) + " · +2", "primary") : ""}</div>
 <div class="fxMeta"><b>Your hand · ${r.hand.length}${mode === "overdrive" ? " / 18" : ""}</b><span>${danger ? "Stack +" + r.pending : r.last ? name(r.last[0]) + " " + r.last[1] : "Opening deal"}</span></div>
 <div class="hand fxHand">${r.hand.map((c, i) => button("play-" + i, face(c), "play", !r.legal[i])).join("")}</div>
 <p>${tips[mode]}</p>
 ${r.history.length ? `<details><summary>Recent moves</summary>${r.history.map(([j, t]) => "<p>" + name(j) + " " + t + "</p>").join("")}</details>` : ""}</section>`;
}
