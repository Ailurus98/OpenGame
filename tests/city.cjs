global.rules = {};
const assert = require("node:assert/strict");
const engine = require("../rules/engine.cjs");
const run = (q) =>
  JSON.parse(engine(JSON.stringify({ id: "city", n: 2, ...q })));
let r = run({ op: "deal" });
const play = (player, type, data = {}) => {
  const t = run({
    op: "move",
    state: r.state,
    player,
    move: { type, ...data },
  });
  assert(!t.error, type);
  r = t;
};
r.state.position[0] = 1;
r.state.phase = "buy";
play(0, "auction");
play(1, "bid");
play(0, "fold");
assert.equal(r.state.lots[1].owner, 1);
assert.equal(r.state.scores[1], 940);
r.state.lots[2].owner = 0;
r.state.lots[4].owner = 1;
assert(
  run({
    op: "move",
    player: 1,
    state: r.state,
    move: { type: "offer", i: 2, price: 5, swap: 2 },
  }).error,
);
play(1, "offer", { i: 2, price: 5, swap: 4 });
play(0, "accept");
assert.equal(r.state.lots[4].owner, 0);
assert.equal(r.state.lots[2].owner, 1);
assert(r.views[1].lots[1].set);
play(1, "develop", { i: 1 });
play(1, "sell", { i: 1 });
play(1, "mortgage", { i: 1 });
assert.equal(r.views[1].lots[1].rent, 0);
play(1, "redeem", { i: 1 });
assert(r.views[1].lots[1].rent > 0);
r.state.phase = "debt";
r.state.scores[1] = -200;
play(1, "bankrupt");
assert.equal(r.state.winner, 0);
console.log("Property market and bankruptcy passed");
// Drive public actions from controlled positions to cover branch points.
r = run({ op: "deal" });
assert(!("deck" in r.views[1]));
assert.equal(r.views[1].remaining, 12);
play(0, "duration", { limit: 16 });
assert.equal(r.state.limit, 16);
const invalid = (player, type, data = {}) =>
  assert(
    run({ op: "move", state: r.state, player, move: { type, ...data } }).error,
  );
invalid(1, "roll");
invalid(0, "duration", { limit: 2 });
const roll = (a, b) => {
  const prev = Math.random,
    values = [(a - 0.5) / 6, (b - 0.5) / 6];
  Math.random = () => values.shift();
  try {
    play(r.turn, "roll");
  } finally {
    Math.random = prev;
  }
};
roll(1, 1);
invalid(0, "duration", { limit: 32 });
play(0, "buy");
assert.equal(r.turn, 0);
roll(1, 1);
play(0, "buy");
roll(2, 2);
assert(r.state.held[0]);
assert.equal(r.turn, 1);
r.state.position[1] = 31;
roll(1, 2);
assert.equal(r.state.laps[1], 1);
assert.equal(r.state.income[0], 13);
play(0, "release");
assert(!r.state.held[0]);
r = run({ op: "deal" });
r.state.lots[1].owner = 0;
r.state.lots[2].owner = 1;
play(0, "offer", { i: 2, price: 110 });
play(1, "counter", { price: 135 });
invalid(0, "counter", { price: 120 });
play(0, "accept");
assert.equal(r.state.scores[0], 815);
play(0, "develop", { i: 1 });
invalid(0, "develop", { i: 1 });
invalid(0, "mortgage", { i: 2 });
play(0, "develop", { i: 2 });
assert.equal(r.state.stock, 34);
play(0, "sell", { i: 2 });
play(0, "sell", { i: 1 });
assert.equal(r.state.stock, 36);
r = run({ op: "deal" });
r.state.deck = [2];
roll(1, 2);
play(0, "resolve");
assert.equal(r.state.permits[0], 1);
r.state.lots[6].owner = 0;
r.state.lots[10].owner = 0;
roll(2, 4);
assert.equal(r.state.paid[1], 48);
r.state.position[0] = 14;
r.state.lots[20].owner = 1;
roll(1, 5);
assert.equal(r.state.paid[0], 42);
r = run({ op: "deal" });
r.state.scores[0] = 5;
r.state.lots[4].owner = 1;
r.state.lots[1].owner = 0;
roll(1, 3);
assert.equal(r.state.phase, "debt");
play(0, "bankrupt");
assert.equal(r.state.scores[1], 955);
assert.equal(r.state.lots[1].owner, 1);
console.log("Harbor City branch checks passed");
