const assert = require("node:assert/strict");
const run = require("../rules/four.cjs");
const initial = (id, n) => run({ id, n, op: "deal" }).state;
const act = (state, move, player = state.turn) =>
  run({
    id: state.pawns ? "superludo" : "teamchess",
    state,
    op: "move",
    player,
    n: state.n,
    move,
  });
assert(run({ id: "teamchess", op: "deal", n: 3 }).error);
const chess = initial("teamchess", 4);
assert.equal(chess.legalMoves.length, 20);
assert.equal(chess.board.filter(Boolean).length, 64);
assert(act(chess, chess.legalMoves[0], 1).error);
assert(act(chess, { from: 189, to: 0 }).error);
for (let p = 0; p < 4; p++) {
  assert.equal(chess.turn, p);
  const m = chess.legalMoves.find((a) => chess.board[a.from].k === "P");
  assert.equal(chess.board[m.from].p, p);
  assert(!act(chess, m).error);
}
// Force a mate on the left edge. The rook covers the escape file.
const mate = initial("teamchess", 4);
mate.board.fill(null);
for (const [r, c, k, p] of [
  [9, 8, "K", 0],
  [3, 0, "K", 1],
  [0, 6, "K", 2],
  [8, 13, "K", 3],
  [3, 2, "Q", 0],
  [8, 1, "R", 0],
])
  mate.board[r * 14 + c] = { p, k, moved: true };
mate.legalMoves = [{ from: 44, to: 43 }];
assert(act(mate, { from: 44, to: 43 }).done);
assert.equal(mate.winner, 0);
assert.match(mate.note, /Checkmate/);
const old = Math.random;
try {
  const roll = (s, n) => {
    Math.random = () => (n - 0.5) / 6;
    assert(!act(s, { action: "roll" }).error);
  };
  const move = (s, pawn, boost = false) =>
    act(s, { action: "move", pawn, boost });
  const s = initial("superludo", 2);
  roll(s, 1);
  roll(s, 2);
  assert.equal(s.turn, 0);
  roll(s, 3);
  assert.equal(s.turn, 1);
  roll(s, 6);
  assert(move(s, 0, true).error);
  move(s, 0);
  roll(s, 6);
  move(s, 0);
  roll(s, 6);
  assert.equal(s.turn, 0);
  assert.equal(s.pawns[1][0], 6);
  s.pawns[0][0] = 28;
  roll(s, 2);
  move(s, 0, true);
  assert.equal(s.boosts[0], 1);
  assert.equal(s.pawns[1][0], -1);
  assert.equal(s.turn, 0);
  s.pawns[0] = [55, 56, 56, 56];
  roll(s, 2);
  assert.equal(s.turn, 1);
  s.turn = 0;
  roll(s, 1);
  assert(move(s, 0).done);
  assert.equal(s.winner, 0);
  const safe = initial("superludo", 4);
  safe.pawns[0][0] = 12;
  safe.pawns[1][0] = 0;
  roll(safe, 1);
  move(safe, 0);
  assert.equal(safe.pawns[1][0], 0);
} finally {
  Math.random = old;
}
console.log(
  "Team turns, mate, launch retries, triple six, turbo, safe squares, captures and exact finish passed",
);
