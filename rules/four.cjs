// Shared public-board games. Compute moves on the host, never accept client-provided effects.
const range = (n) => Array.from({ length: n }, (_, i) => i);
const lane = (p, n) => (n === 2 ? 2 * p : p);
const spot = (p, d, n) => (d < 0 || d > 50 ? -1 : (d + 13 * lane(p, n)) % 52);
const safe = (k) => k % 13 === 0 || k % 13 === 8;
function ludoMoves(s) {
  const p = s.turn,
    result = [];
  for (const [pawn, d] of s.pawns[p].entries()) {
    for (const boost of [false, true]) {
      if (boost && (!s.boosts[p] || d < 0)) continue;
      const end = d < 0 ? (s.die === 6 ? 0 : -1) : d + s.die + (boost ? 2 : 0);
      if (end < 0 || end > 56) continue;
      const k = spot(p, end, s.n);
      const capture = [];
      if (k >= 0 && !safe(k))
        s.pawns.forEach((row, j) => {
          if (p !== j)
            row.forEach((v, i) => {
              if (spot(j, v, s.n) === k) capture.push([j, i]);
            });
        });
      result.push({ pawn, boost, end, capture, safe: k < 0 || safe(k) });
    }
  }
  return result;
}
function advanceSeat(s, again) {
  s.legalMoves = [];
  if (!again) s.tries = 0;
  if (!again) {
    s.sixes = 0;
    s.turn = (s.turn + 1) % s.n;
  }
}
function ludo(s, m) {
  const p = s.turn;
  if (!s.legalMoves.length) {
    if (m.action !== "roll") return false;
    s.die = 1 + Math.floor(Math.random() * 6);
    s.rollCount++;
    s.sixes = s.die === 6 ? s.sixes + 1 : 0;
    s.legalMoves = ludoMoves(s);
    s.note = "Seat " + (p + 1) + " rolled " + s.die;
    if (s.sixes === 3) {
      s.note += " · Third six forfeits the roll";
      advanceSeat(s, false);
    } else if (
      !s.legalMoves.length &&
      s.pawns[p].every((x) => x === -1 || x === 56) &&
      s.die !== 6 &&
      s.tries < 2
    ) {
      s.tries++;
      s.note += " · Try again (" + (s.tries + 1) + "/3)";
    } else if (!s.legalMoves.length) {
      s.note += " · No move";
      advanceSeat(s, s.die === 6);
    }
    return true;
  }
  const a = s.legalMoves.find(
    (x) => m.action === "move" && x.pawn === m.pawn && x.boost === m.boost,
  );
  if (!a) return false;
  s.tries = 0;
  s.pawns[p][a.pawn] = a.end;
  if (a.boost) s.boosts[p]--;
  for (const [j, i] of a.capture) s.pawns[j][i] = -1;
  s.last = { p, pawn: a.pawn };
  s.note =
    "Seat " +
    (p + 1) +
    (a.boost ? " used turbo" : " moved") +
    " · " +
    (a.capture.length
      ? "Captured " + a.capture.length
      : a.end === 56
        ? "Home!"
        : a.end === 0
          ? "Launched"
          : "Pawn " + (a.pawn + 1));
  if (s.pawns[p].every((d) => d === 56)) s.winner = p;
  const bonus = s.die === 6 || a.capture.length > 0 || a.end === 56;
  if (bonus && s.winner == null) s.note += " · Roll again";
  advanceSeat(s, bonus);
  return true;
}
const forward = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
const diagonal = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const around = forward.concat(diagonal);
const knights = diagonal.flatMap(([r, c]) => [
  [r * 2, c],
  [r, c * 2],
]);
const inside = (r, c) =>
  r >= 0 &&
  r < 14 &&
  c >= 0 &&
  c < 14 &&
  ((r >= 3 && r <= 10) || (c >= 3 && c <= 10));
const rotate = (r, c, p) => {
  for (let i = 0; i < p; i++) [r, c] = [c, 13 - r];
  return r * 14 + c;
};
const relative = (i, p) => rotate(Math.floor(i / 14), i % 14, (4 - p) % 4);
function setup(s) {
  s.board = range(196).map(() => null);
  s.quiet = 0;
  for (const p of range(4)) {
    for (const j of range(8)) {
      s.board[rotate(13, j + 3, p)] = { p, k: "RNBQKBNR"[j] };
      s.board[rotate(12, j + 3, p)] = { p, k: "P" };
    }
  }
}
function targets(b, i, attacks = false) {
  const { p, k, moved } = b[i],
    r = Math.floor(i / 14),
    c = i % 14,
    options = [];
  const put = (a, d) => {
    if (!inside(a, d)) return false;
    const at = a * 14 + d,
      t = b[at];
    if (!t || t.p % 2 !== p % 2) options.push(at);
    return !t;
  };
  if (k === "P") {
    const [x, y] = forward[p];
    if (!attacks && inside(r + x, c + y) && !b[i + 14 * x + y]) {
      put(r + x, c + y);
      if (!moved && !b[i + 28 * x + 2 * y]) put(r + 2 * x, c + 2 * y);
    }
    for (const z of [-1, 1]) {
      const a = r + x + z * y,
        d = c + y + z * x;
      if (attacks || b[a * 14 + d]) put(a, d);
    }
  } else if (k === "N" || k === "K") {
    for (const [x, y] of k === "N" ? knights : around) put(r + x, c + y);
  } else
    for (const [x, y] of k === "R" ? forward : k === "B" ? diagonal : around) {
      for (let j = 1; j <= 13; j++) if (!put(r + j * x, c + j * y)) break;
    }
  return options;
}
function check(b, p) {
  const king = b.findIndex((t) => t?.k === "K" && t.p === p);
  return b.some(
    (t, i) => t && t.p % 2 !== p % 2 && targets(b, i, true).includes(king),
  );
}
function apply(b, m, promote) {
  const t = b[m.from];
  b[m.to] = { p: t.p, k: m.promote ? promote : t.k, moved: true };
  b[m.from] = null;
  if (m.rook != null) {
    b[m.mid] = { p: t.p, k: "R", moved: true };
    b[m.rook] = null;
  }
}
function legal(s) {
  const b = s.board,
    p = s.turn,
    out = [];
  s.check = check(b, p);
  b.forEach((t, i) => {
    if (!t || t.p !== p) return;
    const test = (m) => {
      const copy = b.slice();
      apply(copy, m, "Q");
      if (!check(copy, p)) out.push(m);
    };
    for (const to of targets(b, i)) {
      if (b[to]?.k === "K") continue;
      const m = { from: i, to };
      if (t.k === "P" && relative(to, p) < 4 * 14) m.promote = true;
      test(m);
    }
    if (t.k === "K" && !t.moved && !s.check) {
      for (const sign of [-1, 1]) {
        const dest = (n) => rotate(13, 7 + sign * n, p);
        const len = sign === 1 ? 3 : 4,
          rook = dest(len);
        if (b[rook]?.k !== "R" || b[rook].p !== p || b[rook].moved) continue;
        if (range(len - 1).some((j) => b[dest(j + 1)])) continue;
        const mid = dest(1),
          copy = b.slice();
        apply(copy, { from: i, to: mid });
        if (!check(copy, p)) test({ from: i, to: dest(2), rook, mid });
      }
    }
  });
  return out;
}
function chess(s, m) {
  const a = s.legalMoves.find((x) => x.from === m.from && x.to === m.to);
  if (!a || (a.promote && !["Q", "R", "B", "N"].includes(m.choice ?? "Q")))
    return false;
  const b = s.board,
    t = b[a.from],
    captured = b[a.to];
  s.quiet = captured || t.k === "P" ? 0 : s.quiet + 1;
  apply(b, a, m.choice ?? "Q");
  s.last = a;
  s.turn = (s.turn + 1) % 4;
  s.legalMoves = legal(s);
  const label = (i) => "abcdefghijklmn"[i % 14] + (14 - Math.floor(i / 14));
  s.note =
    "Seat " +
    (t.p + 1) +
    " · " +
    t.k +
    " " +
    label(a.from) +
    (captured ? " × " + captured.k + " " : " → ") +
    label(a.to) +
    (a.promote ? " = " + b[a.to].k : "") +
    (s.check ? " · Check" : "");
  if (!s.legalMoves.length) {
    s.winner = s.check ? 1 - (s.turn % 2) : -1;
    s.note += s.check ? "mate" : " · Stalemate";
  } else if (s.quiet >= 120) {
    s.winner = -1;
    s.note = "Draw after 120 moves without a capture or pawn move";
  }
  return true;
}
module.exports = ({ op, id, n, state, player, move }) => {
  const race = typeof OPENGAME_EMBEDDED === "undefined" && id === "superludo";
  if (!Number.isInteger(n) || n < (race ? 2 : 4) || n > 4)
    return { error: "seats" };
  const s = state || { n, turn: 0, winner: null, step: 0, legalMoves: [] };
  if (op === "deal") {
    if (race)
      Object.assign(s, {
        pawns: range(n).map(() => [-1, -1, -1, -1]),
        boosts: range(n).map(() => 2),
        die: 0,
        rollCount: 0,
        sixes: 0,
        tries: 0,
      });
    else {
      setup(s);
      s.legalMoves = legal(s);
    }
  } else {
    if (
      op !== "move" ||
      s.winner != null ||
      player !== s.turn ||
      !move ||
      !(race ? ludo(s, move) : chess(s, move))
    )
      return { error: "move" };
    s.step++;
  }
  return {
    state: s,
    turn: s.turn,
    done: s.winner != null,
    views: range(n).map(() => s),
  };
};

// Score checks, protection of the partner and exposure to recapture from public positions.
module.exports.tactics = (v, m) => {
  const b = v.board.slice(),
    p = v.turn,
    partner = (p + 2) % 4;
  apply(b, m, "Q");
  const risk = { Q: 9, R: 5, N: 3, B: 3, P: 1, K: 0 };
  const threatened = b.some(
    (t, i) => t && t.p % 2 !== p % 2 && targets(b, i, true).includes(m.to),
  );
  return (
    (check(b, (p + 1) % 4) ? 5 : 0) +
    (check(b, (p + 3) % 4) ? 2 : 0) -
    (check(b, partner) ? 12 : 0) -
    (threatened ? risk[b[m.to].k] * 3 : 0)
  );
};
