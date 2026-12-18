const assert = require("node:assert/strict");
const catalog = require("../catalog.json");
const fs = require("node:fs");
const dir = "../rules/gamenest/games/";
global.rules = Object.fromEntries(
  fs
    .readdirSync("rules/gamenest/games")
    .filter((f) => f.endsWith(".js"))
    .map((f) => [f.slice(0, -3), require(dir + f)]),
);
const advance = require("../rules/engine.cjs");
const first = {
  mafia: { type: "deal", mafia: 1 },
  signal100: { type: "lock", value: 30, round: 1 },
  pulsegrid: { type: "lock", value: 1, round: 1 },
  lasttrain: { type: "lock", value: 0, round: 1 },
  tictactoe: { cell: 0 },
  gomoku: { row: 6, col: 7 },
  teamchess: (s) => s.legalMoves[0],
  chess: { from: { row: 6, col: 4 }, to: { row: 4, col: 4 } },
  checkers: { from: { row: 5, col: 0 }, to: { row: 4, col: 1 } },
  connect4: { col: 1 },
  reversi: { row: 2, col: 3 },
  go9: { row: 3, col: 3 },
  fleet: { type: "ready" },
  texas: { action: "call" },
  doudizhu: { score: 3 },
  paodekuai: (s) => ({ cards: [s.firstCard] }),
  guandan: (s, i) => ({ cards: [s.hands[i][0].id] }),
  "mahjong-sichuan": { type: "void", suit: "wan" },
  "mahjong-cantonese": (s, i) => ({
    type: "discard",
    tileId: s.hands[i][0].id,
  }),
  bigtwo: (s, i) => ({ cards: [s.hands[i][0].id] }),
  hearts: (s, i) => ({ cards: s.hands[i].slice(0, 3).map((c) => c.id) }),
  blackjack: { type: "bet", amount: 25 },
  cipher: { target: 1, slot: 0, guess: 1 },
  runs: { type: "draw" },
  bluff: { card: 0 },
  realm: { target: 1, card: 0 },
  city: { type: "roll" },
  superludo: { action: "roll" },
  prism: { type: "draw" },
  fuse: { add: 1 },
  werewolf: { type: "kill", target: 1 },
  undercover: { type: "ready" },
  drawguess: { type: "stroke", path: [1, 1, 2, 2] },
  quiz: { option: 0 },
  liarsdice: { type: "bid", face: 2, qty: 1 },
  oldmaid: { cardIndex: 0 },
  numberbomb: { guess: 40 },
  truth: { type: "truth" },
  tray: { stack: 0 },
  sudoku: { type: "hint" },
  merge: { direction: "right" },
  minesweeper: { action: "reveal", row: 0, col: 0 },
  orbit: { direction: "down" },
  snakebattle: { direction: "down" },
  pool: { type: "place", x: 150, y: 250 },
  snooker: { type: "place", x: 200, y: 300 },
};
let passed = 0;
for (const { id, min: n } of catalog.slice(2)) {
  try {
    const run = (op, extra) =>
      JSON.parse(advance(JSON.stringify({ op, id, n, ...extra })));
    const { state, views, turn } = run("deal");
    assert.equal(views.length, n);
    const player =
      id === "werewolf" ? state.roles.indexOf("wolf") : Math.max(0, turn);
    let move =
      typeof first[id] === "function" ? first[id](state, player) : first[id];
    if (id === "werewolf")
      move = {
        type: "kill",
        target:
          state.roles.indexOf("villager") < 0
            ? -1
            : state.roles.indexOf("villager"),
      };
    let result = run("move", { state, move, player });
    if (id === "merge" && result.error)
      result = run("move", { state, move: { direction: "left" }, player });
    assert(
      !result.error,
      JSON.stringify({ id, player, turn, move, error: result.error }),
    );
    if (["pool", "snooker"].includes(id)) {
      result = run("move", {
        state: result.state,
        move: { type: "shot", angle: 0, power: 0.9 },
        player,
      });
      assert(!result.error, result.error);
    }
    assert.notDeepEqual(result.state, state);
    for (const view of views)
      for (const key of [
        "deck",
        "shoe",
        "solution",
        "ships",
        "questions",
        "wire",
        "words",
      ])
        assert(!(key in view), id + " leaks " + key);
    if (id === "numberbomb") assert.equal(views[0].bomb, null);
    if (id === "drawguess") assert(!views[1].word);
    if (id === "undercover")
      assert.equal(new Set(views.map((v) => v.word)).size, 2);
    if (id === "liarsdice") assert(views[0].dice[1].every((x) => x === null));
    if (id === "doudizhu") assert(!views[0].board && !views[0].hands);
    if (id === "werewolf")
      assert(
        views.some((v) => v.roles.some((r) => r == null || r === "unknown")),
      );
    if (id === "fleet") assert(!views[0].ships);
    if (process.env.PROBE)
      console.log(
        id,
        turn,
        state.phase,
        result.state.phase,
        JSON.stringify(views[0]).length,
      );
    passed++;
  } catch (e) {
    console.error(id, e.message);
    process.exitCode = 1;
  }
}
console.log(passed + " additional games dealt and moved");
