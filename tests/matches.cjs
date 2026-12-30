// Replay full tables across the same JSON boundary as the embedded engine.
// Fixed randomness applies only to this test process.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const catalog = require("../catalog.json");
const dir = "../rules/gamenest/games/";
global.rules = Object.fromEntries(
  fs
    .readdirSync("rules/gamenest/games")
    .filter((f) => f.endsWith(".js"))
    .map((f) => [f.slice(0, -3), require(dir + f)]),
);
const advance = require("../rules/engine.cjs");
function finalBets(chips, amount) {
  const run = (op, data) =>
    JSON.parse(
      advance(
        JSON.stringify({ id: "blackjack", n: chips.length, op, ...data }),
      ),
    );
  let result = run("deal");
  const { state } = result;
  state.chips = chips;
  state.round = state.totalRounds;
  // Deal low cards to each seat and a natural blackjack to the dealer.
  state.shoe.push(
    { rank: "K", suit: "s" },
    { rank: "A", suit: "s" },
    ...chips.flatMap((_, i) => [
      { rank: "5", suit: "sh"[i] },
      { rank: "6", suit: "sh"[i] },
    ]),
  );
  for (let player = 0; player < chips.length; player++) {
    result = run("move", {
      state: result.state,
      player,
      move: { type: "bet", amount },
    });
  }
  assert(result.done);
  assert(result.views.every((v) => v.winner === result.state.winner));
  return result.state.winner;
}
assert.equal(finalBets([100, 200], 10), 1);
assert.equal(finalBets([100, 100], 10), -1, "tied chip totals");
assert.equal(finalBets([100, 100], "all"), -2, "house took every chip");
assert.equal(finalBets([100], "all"), -2, "solo all-in loss");

for (const id of ["numberbomb", "sudoku"]) {
  const run = (op, data) =>
    JSON.parse(advance(JSON.stringify({ id, n: 1, player: 0, op, ...data })));
  let result = run("deal");
  for (let i = 0; i < 3; i++) {
    const { state } = result;
    let move = { guess: state.bomb };
    if (id === "sudoku") {
      const blank = state.puzzle.flat().indexOf(0);
      const row = Math.floor(blank / 9),
        col = blank % 9;
      move = { row, col, val: (state.solution[row][col] % 9) + 1 };
    }
    result = run("move", { state, move });
  }
  assert(result.done);
  assert.equal(result.views[0].winner, -2, id + " solo loss");
}

const cases = [
  "doudizhu",
  "paodekuai",
  "guandan",
  "bigtwo",
  "hearts",
  "checkers",
  "reversi",
  "mahjong-sichuan",
  "mahjong-cantonese",
  "superludo",
  "sudoku",
  "minesweeper",
  "prism",
  "runs",

  "werewolf",
  "merge",
  "teamchess",
  "pool",
  "snooker",
];
for (const id of cases) {
  let seed = 73;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const n = catalog.find((g) => g.id === id).min;
  const run = (op, data) =>
    JSON.parse(advance(JSON.stringify({ id, n, op, ...data })));
  let r = run("deal"),
    i = 0;
  try {
    while (!r.done && i++ < 1600) {
      let { state: s, turn, views } = r;
      let player = Math.max(0, turn),
        move,
        op = "move";
      const g = rules[id];
      switch (id) {
        case "paodekuai":
        case "doudizhu":
        case "guandan":
          move =
            s.phase === "roundEnd"
              ? { action: "next_round" }
              : s.phase === "bidding"
                ? { score: 3 }
                : g.timeoutMove(s, player);
          break;
        case "bigtwo":
          move = g.botFallback(s, player);
          break;
        case "hearts":
          if (s.phase === "passing")
            player = views.findIndex((_, j) => !s.passSubmissions[j]);
          move = { pass: true };
          break;
        case "pool":
        case "snooker":
          move =
            s.phase === "ball_in_hand"
              ? id === "pool"
                ? { type: "place", x: 150, y: 250 }
                : { type: "place", x: 200, y: 300 }
              : { type: "shot", angle: Math.PI, power: 0.1 };
          break;
        case "teamchess":
        case "reversi":
        case "checkers":
          move = views[player].legalMoves[0] || { pass: true };
          break;
        case "mahjong-sichuan":
        case "mahjong-cantonese": {
          const hand = views[player].myHand;
          const tile =
            hand.find((t) => t.k === s.voidSuit?.[player]) || hand[0];
          move =
            s.phase === "void"
              ? { type: "void", suit: "wan" }
              : s.phase === "claim"
                ? { type: "pass" }
                : { type: "discard", tileId: tile.id };
          break;
        }
        case "superludo":
          move = s.legalMoves.length
            ? { action: "move", ...s.legalMoves[0] }
            : { action: "roll" };
          break;
        case "sudoku": {
          const cell = s.puzzle
            .flat()
            .map((v, k) => (v ? -1 : k))
            .filter((k) => k >= 0)[i - 1];
          const row = Math.floor(cell / 9),
            col = cell % 9;
          move = { row, col, val: s.solution[row][col] };
          break;
        }
        case "minesweeper": {
          const cell = s.revealed[0]
            .flat()
            .findIndex((v, k) => !v && !s.mines[0].flat()[k]);
          move = {
            action: "reveal",
            row: Math.floor(cell / s.cols),
            col: cell % s.cols,
          };
          break;
        }
        case "prism": {
          const card = s.hands[player].findIndex(
            (c) => c.rank === s.top.rank || c.suit === s.suit,
          );
          move = card === -1 ? { type: "draw" } : { card };
          break;
        }
        case "runs":
          move = { type: "draw" };
          break;
        case "werewolf": {
          if (s.phase === "night_wolf") {
            player = g.getPendingActors(s).find((j) => s.roles[j] === "wolf");
            if (player != null) {
              move = {
                type: "kill",
                target: s.roles.findIndex(
                  (role, j) => role !== "wolf" && s.alive[j],
                ),
              };
              break;
            }
          }
          op = "tick";
          break;
        }
        case "merge": {
          for (const direction of ["down", "left", "right", "up"]) {
            move = { direction };
            if (!run(op, { player, state: s, move }).error) break;
          }
          break;
        }
      }
      const result = run(op, { player, state: s, move });
      assert(
        !result.error,
        JSON.stringify({ phase: s.phase, player, move, error: result.error }),
      );
      r = result;
    }
    assert(r.done, "unfinished " + r.state.phase);
    console.log(id, i, "actions", r.state.winner);
  } catch (e) {
    console.error(id, i, e.message);
    process.exitCode = 1;
  }
}
