require("./catalog.cjs");
let seed = 201;
Math.random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const run = (q) =>
  JSON.parse(require("../rules/engine.cjs")(JSON.stringify(q)));
for (const { id, min } of require("../catalog.json").slice(2)) {
  if (id === "mafia") continue;
  const n = Math.max(2, min),
    bots = Array.from({ length: n }, (_, i) => i);
  let i = 0;
  try {
    const args = { id, n, bots };
    let r = run({ ...args, op: "deal" });
    const limit =
      id === "city" ? 1800 : ["pool", "snooker"].includes(id) ? 600 : 1800;
    while (i++ < limit && !r.done) {
      if (id === "snakebattle" && i % 2 === 0) {
        r = run({ ...args, state: r.state, op: "tick" });
        continue;
      }
      bots.push(bots.shift());
      const a = run({ ...args, ...r, op: "bot" });
      if (!a.move) {
        if (id === "drawguess") continue;
        if (
          [
            "werewolf",
            "blackjack",
            "liarsdice",
            "snakebattle",
            "orbit",
          ].includes(id)
        ) {
          r = run({ ...args, state: r.state, op: "tick" });
          continue;
        }
        throw Error("stuck " + r.turn + " " + r.state.phase);
      }
      const t = run({
        ...args,
        state: r.state,
        op: "move",
        player: a.p,
        move: a.move,
      });
      if (t.error) throw Error(t.error);
      r = t;
    }
    if (!r.done) throw Error("simulation timeout");
    console.log(id, i, r.done);
  } catch (e) {
    console.log("FAIL", id, i, e.message);
    process.exitCode = 1;
  }
}
