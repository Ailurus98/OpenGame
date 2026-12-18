import { piece } from "./pieces";
import { pipDie } from "./kit";
import "./four.css";
type Data = Record<string, any>;
type Pick = (
  label: string,
  fn: () => void,
  cls?: string,
  disabled?: boolean,
  desc?: string,
) => string;
const colors = ["#ff705a", "#68aaff", "#ffcd47", "#56d9ad"];
const shapes = ["●", "◆", "▲", "■"];
const list = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
function rotate(r: number, c: number, p: number, size: number) {
  for (let i = 0; i < p; i++) [r, c] = [c, size - 1 - r];
  return r * size + c;
}
export function four(
  id: string,
  v: Data,
  me: number,
  who: (p: number) => string,
  pick: Pick,
  send: (m: Data) => void,
  chosen: number[],
  toggle: (i: number, one: boolean) => void,
) {
  const mine = me === v.turn && v.winner == null,
    legal: Data[] = v.legalMoves;
  const marker = (p: number) =>
    `<span class="quadSeat ${v.turn === p && v.winner == null ? "lit" : ""}" style="--seat:${colors[p]}"><b>${shapes[p]}</b> ${p === me ? "You" : who(p)}${v.pawns ? " · " + v.pawns[p].filter((d: number) => d === 56).length + "/4" : ""}</span>`;
  if (id === "teamchess") {
    const desc: Record<string, string> = {
      K: "King",
      Q: "Queen",
      R: "Rook",
      P: "Pawn",
      B: "Bishop",
      N: "Knight",
    };
    const grid = list(196, (j) => {
      const row = Math.floor(j / 14),
        col = j % 14,
        i = rotate(row, col, me, 14);
      if ((row < 3 || row > 10) && (col < 3 || col > 10))
        return '<span class="voidCell"></span>';
      const c = v.board[i],
        a = legal.find((m) => m.from === chosen[0] && m.to === i),
        source = legal.some((m) => m.from === i);
      const label = "abcdefghijklmn"[i % 14] + (14 - Math.floor(i / 14));
      const cls = [
        "quadCell",
        (row + col) % 2 ? "ivory" : "sand",
        v.last?.to === i || v.last?.from === i ? "moved" : "",
        i === chosen[0] ? "focus" : "",
        a ? "target" : "",
        v.check && c?.k === "K" && c.p === v.turn ? "inCheck" : "",
      ].join(" ");
      return pick(
        c ? piece(c.k, 0, colors[c.p]) : "",
        () => {
          if (a)
            send({
              from: a.from,
              to: i,
              choice:
                (document.getElementById("quadPromote") as HTMLSelectElement)
                  ?.value || "Q",
            });
          else toggle(i, true);
        },
        cls,
        !mine || (!source && !a),
        label +
          (c ? " · " + who(c.p) + " " + desc[c.k] : "") +
          (a ? " · Move here" : ""),
      );
    });
    return `<div class="quadTeams"><div>A ${marker(0)}${marker(2)}</div><div>B ${marker(1)}${marker(3)}</div></div>
 <div class="quadBoard">${grid}</div>
 ${v.winner == null ? `<p>Partner · ${who((me + 2) % 4)} · ${v.check ? "Check!" : legal.length + " legal moves"}</p>${legal.some((m) => m.promote) && mine ? '<label>Promote to <select id="quadPromote"><option value="Q">Queen</option><option value="N">Knight</option><option value="R">Rook</option><option value="B">Bishop</option></select></label>' : ""}` : ""}`;
  }
  const n = v.n,
    seat = (p: number) => (n === 2 ? p * 2 : p),
    point = (r: number, c: number, p: number) =>
      rotate(r, c, (p + 4 - seat(me)) % 4, 15);
  const route: number[] = [],
    tiles: string[] = Array(225).fill("");
  const track = [
    [6, 1],
    [6, 2],
    [6, 3],
    [6, 4],
    [6, 5],
    [5, 6],
    [4, 6],
    [3, 6],
    [2, 6],
    [1, 6],
    [0, 6],
    [0, 7],
    [0, 8],
  ];
  let bases = "";
  for (let t = 0; t < 4; t++) {
    const p = n === 2 ? (t % 2 === 0 ? t / 2 : -1) : t < n ? t : -1,
      color = colors[p] || "#9da7af";
    const k = point(2, 2, t);
    bases += `<div class="lBase" style="--seat:${color};grid-area:${Math.floor(k / 15) < 6 ? 1 : 10}/${k % 15 < 6 ? 1 : 10}/span 6/span 6">${p === -1 ? "" : shapes[p]}</div>`;
    track.forEach(([r, c], i) => {
      const q = point(r, c, t);
      route.push(q);
      tiles[q] =
        `<span class="lStep" style="background:${i === 0 ? color : "#fff7e6"}">${i === 0 || i === 8 ? "★" : ""}</span>`;
    });
    for (let i = 1; i <= 6; i++)
      tiles[point(7, i, t)] =
        `<span class="lStep" style="background:${color}">${i === 6 ? "◆" : ""}</span>`;
  }
  tiles[112] = '<span class="lStar">✦</span>';
  const stacks = new Map<number, string[]>();
  const go = (m: Data) =>
    send({ action: "move", pawn: m.pawn, boost: m.boost });
  const boost = chosen[0] === 1;
  v.pawns.forEach((row: number[], p: number) =>
    row.forEach((d, j) => {
      const t = seat(p);
      const pos =
        d < 0
          ? point(1 + Math.floor(j / 2) * 3, 1 + (j % 2) * 3, t)
          : d <= 50
            ? route[(13 * t + d) % 52]
            : point(7, d - 50, t);
      const move = legal.find((m) => m.pawn === j && m.boost === boost);
      const active = mine && p === me && move;
      const token = pick(
        `<b style="background:${colors[p]}">${j + 1}</b>`,
        () => go(move!),
        "lPawn" + (active ? " canMove" : ""),
        !active,
        "Seat " + (p + 1) + " pawn " + (j + 1),
      );
      const a = stacks.get(pos) || [];
      a.push(token);
      stacks.set(pos, a);
    }),
  );
  const board = tiles
    .map(
      (s, i) =>
        `<div class="lCell" style="grid-area:${1 + Math.floor(i / 15)}/${(i % 15) + 1}">${s}${stacks.has(i) ? '<span class="pawnGroup">' + stacks.get(i)!.join("") + "</span>" : ""}</div>`,
    )
    .join("");
  return `<div class="lRoster">${list(n, marker)}</div><div class="lBoard">${bases}${board}</div>
 ${
   v.winner == null
     ? `<div class="lControls">${v.die ? pipDie(v.die) : ""}${!legal.length ? pick("Roll die", () => send({ action: "roll" }), "primary", !mine) : mine ? pick("Turbo +2 · " + v.boosts[me], () => toggle(1, true), boost ? "primary" : "soft", !legal.some((m) => m.boost)) : "Choosing a pawn…"}</div>
 ${
   mine && legal.length
     ? '<div class="lControls">' +
       legal
         .filter((m) => m.boost === boost)
         .map((m) =>
           pick(
             m.pawn +
               1 +
               " → " +
               (m.end === 56 ? "Home" : m.end === 0 ? "Start" : m.end) +
               (m.capture.length ? " ×" + m.capture.length : ""),
             () => go(m),
             "soft",
           ),
         )
         .join("") +
       "</div>"
     : ""
 }`
     : ""
 }`;
}
