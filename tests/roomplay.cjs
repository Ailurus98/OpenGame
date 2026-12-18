const assert = require("node:assert/strict"),
  run = require("../rules/roomplay.cjs");
const base = { id: "mafia", n: 7 };
const setup = run({ ...base, op: "deal" });
let state = setup.state;
const send = (player, type, fields = {}) =>
  run({ ...base, state, player, op: "move", move: { type, ...fields } });
const deal = { mafia: 2, moderator: true, doctor: true, detective: true };
assert(send(1, "deal", deal).error);
assert(send(0, "deal", { ...deal, mafia: 3 }).error);
const r = send(0, "deal", deal);
assert.equal(r.views[0].role, "Moderator");
assert.equal(r.views[0].roster.length, 7);
assert.equal(r.views.filter((v) => v.role === "Mafia").length, 2);
for (const v of r.views.slice(1)) assert(!v.roster && !v.roles && !v.ballots);
assert(send(1, "clock", { period: "Discussion", seconds: 60 }).error);
assert(send(1, "open").error);
send(0, "toggle", { seat: 6 });
send(0, "open");
const v = (i, target, ballot = 1) => send(i, "vote", { target, ballot });
assert(v(0, 1).error && v(6, 1).error && v(1, 6).error && v(1, 1).error);
const locked = v(1, 2);
assert(locked.views[1].voted && !locked.views[2].voted);
for (const x of locked.views) assert(!x.ballots && !x.tally && x.cast === 1);
assert(v(1, 3).error);
v(2, 1);
v(3, 1);
v(4, 2);
const tied = v(5, -1);
assert.deepEqual(tied.views[2].tally, [0, 2, 2, 0, 0, 0, 0, 1]);
assert.equal(tied.state.ballots, null);
send(0, "open");
assert(v(1, 2, 1).error);
assert(!v(1, 2, 2).error);
send(0, "cancel");
assert(!state.ballots);
assert(send(1, "finish").error);
assert(send(0, "finish").views.every((x) => x.roster.length === 7));
for (const id of ["signal100", "pulsegrid", "lasttrain"]) {
  const first = run({ id, n: 3, op: "deal" });
  const lock = (p, value, round = 1) =>
    run({
      id,
      n: 3,
      state: first.state,
      op: "move",
      player: p,
      move: { type: "lock", round, value },
    });
  assert(lock(0, 900).error);
  const second = lock(0, 1);
  assert.equal(second.views[1].mine, null);
  assert(!("picks" in second.views[1]));
  assert(lock(0, 1).error);
  lock(1, 1);
  const end = lock(2, 1);
  assert.deepEqual(end.views[0].last.picks, [1, 1, 1]);
  assert(lock(0, 1).error);
}
console.log(
  "Moderator, role privacy, ballot privacy, re-vote and sealed trial choices passed",
);
