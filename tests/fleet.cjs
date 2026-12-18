const assert = require("node:assert/strict");
const run = require("../rules/fleet.cjs");
const deal = () => run({ op: "deal", n: 2 });
assert(!require("../catalog.json").some((g) => g.id === "twentyfour"));
for (let k = 0; k < 100; k++) {
  const { views } = deal();
  for (const v of views) {
    assert.deepEqual(
      v.home.map((a) => a.length),
      [6, 5, 4, 4, 3, 3, 2],
    );
    assert.equal(new Set(v.home.flat()).size, 27);
    assert(v.home.flat().every((x) => x >= 0 && x < 144));
    assert(v.contacts.every((a) => a === null) && !v.yards);
  }
}
const { state } = deal();
function act(player, type, data = {}) {
  return run({ op: "move", n: 2, state, player, move: { type, ...data } });
}
const place = (cell, vertical) => act(0, "place", { ship: 0, cell, vertical });
assert(place(11, false).error);
assert(place(143, true).error);
assert(place(state.yards[0][1][0], false).error);
assert(
  !place(
    state.yards[0][0][0],
    state.yards[0][0][1] - state.yards[0][0][0] === 12,
  ).error,
);
assert(!act(0, "ready").error);
assert(act(0, "shuffle").error);
assert(act(0, "fire", { cell: 7 }).error);
assert.equal(act(1, "ready").turn, 0);
assert(act(1, "fire", { cell: 1 }).error);
assert(act(0, "scan", { cell: 0 }).error);
let result = act(0, "scan", { cell: 13 });
assert.equal(result.turn, 1);
assert.equal(result.views[0].scans[0].area.length, 9);
assert.deepEqual(result.views[1].scans, []);
assert(result.views[1].log.every((l) => l.result === "Sonar sweep"));
act(1, "fire", { cell: 0 });
assert(act(0, "scan", { cell: 13 }).error);
act(0, "scan", { cell: 130 });
assert(act(1, "fire", { cell: 0 }).error);
act(1, "fire", { cell: 1 });
assert(act(0, "scan", { cell: 70 }).error);
assert(act(0, "fire", { cell: 144 }).error);
let shot = 2;
for (const [i, a] of state.yards[1].entries()) {
  for (const [j, cell] of a.entries()) {
    result = act(0, "fire", { cell });
    assert(!result.error);
    assert.deepEqual(
      result.views[0].contacts[i],
      j === a.length - 1 ? a : null,
    );
    if (!result.done) act(1, "fire", { cell: shot++ });
  }
}
assert(result.done && result.views[0].winner === 0);
assert(act(1, "fire", { cell: 125 }).error);
console.log("Fog Fleet deployment, sonar, secrecy, sinking and ending passed");
