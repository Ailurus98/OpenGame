// Fog Fleet: host-owned ship positions, one public firing log and private sonar reports.
const types = [
  "Carrier",
  "Dreadnought",
  "Cruiser",
  "Submarine",
  "Frigate",
  "Corvette",
  "Patrol",
];
const sizes = [6, 5, 4, 4, 3, 3, 2],
  side = 12,
  total = side * side;
const cells = Array.from({ length: total }, (_, i) => i);
const valid = (i) => Number.isInteger(i) && i >= 0 && i < total;
const coord = (i) => "ABCDEFGHIJKL"[Math.floor(i / side)] + ((i % side) + 1);
const zone = (i) =>
  cells.filter(
    (j) =>
      Math.abs((j % side) - (i % side)) <= 1 &&
      Math.abs(Math.floor(j / side) - Math.floor(i / side)) <= 1,
  );
function line(start, vertical, size) {
  if (!valid(start) || typeof vertical !== "boolean") return null;
  if ((vertical ? Math.floor(start / side) : start % side) + size > side)
    return null;
  return Array.from(
    { length: size },
    (_, j) => start + j * (vertical ? side : 1),
  );
}
const paths = sizes.map((size) =>
  cells
    .flatMap((i) => [line(i, false, size), line(i, true, size)])
    .filter(Boolean),
);
function deploy() {
  const used = new Set();
  return paths.map((lines) => {
    const free = lines.filter((a) => a.every((x) => !used.has(x)));
    const ship = free[Math.floor(Math.random() * free.length)];
    ship.forEach((x) => used.add(x));
    return ship;
  });
}
const sunk = (a, shots) => a.every((x) => shots.includes(x));
function view(s, p) {
  const q = 1 - p,
    enemy = s.yards[q],
    home = s.yards[p],
    shots = s.shots[p],
    incoming = s.shots[q];
  return {
    phase: s.phase,
    step: s.step,
    ready: s.ready,
    side,
    types,
    sizes,
    home,
    incoming,
    shots,
    hits: shots.filter((x) => enemy.some((a) => a.includes(x))),
    scans: s.scans[p],
    log: s.log,
    contacts: enemy.map((a) => (s.winner != null || sunk(a, shots) ? a : null)),
    winner: s.winner,
  };
}
function act(s, p, m) {
  const q = 1 - p;
  if (s.phase === "deploy") {
    if (s.ready[p]) return false;
    if (m.type === "shuffle") s.yards[p] = deploy();
    else if (m.type === "place") {
      if (!Number.isInteger(m.ship) || !sizes[m.ship]) return false;
      const a = line(m.cell, m.vertical, sizes[m.ship]);
      if (
        !a ||
        s.yards[p].some((b, i) => i !== m.ship && b.some((x) => a.includes(x)))
      )
        return false;
      s.yards[p][m.ship] = a;
    } else if (m.type === "ready") {
      s.ready[p] = true;
      if (s.ready.every(Boolean)) {
        s.turn = 0;
        s.phase = "battle";
      }
    } else return false;
    return true;
  }
  if (p !== s.turn || !valid(m.cell)) return false;
  const target = m.cell,
    yard = s.yards[q],
    shots = s.shots[p];
  let result;
  if (m.type === "scan") {
    const area = zone(target);
    if (
      area.length !== 9 ||
      s.scans[p].length >= 2 ||
      s.scans[p].some((x) => x.cell === target)
    )
      return false;
    const count = yard.flat().filter((i) => area.includes(i)).length;
    s.scans[p].push({ cell: target, area, count });
    result = "Sonar sweep";
  } else if (m.type === "fire") {
    if (shots.includes(target)) return false;
    shots.push(target);
    const index = yard.findIndex((a) => a.includes(target));
    result =
      coord(target) +
      " · " +
      (index < 0
        ? "Miss"
        : sunk(yard[index], shots)
          ? types[index] + " sunk"
          : "Hit");
    if (yard.every((a) => sunk(a, shots))) {
      s.winner = p;
      s.phase = "over";
    }
  } else return false;
  s.log.unshift({ p, result });
  s.log.length = Math.min(6, s.log.length);
  s.turn = q;
  return true;
}
module.exports = ({ op, state, player, move, n }) => {
  if (n !== 2) return { error: "seats" };
  const s =
    op === "deal"
      ? {
          yards: [deploy(), deploy()],
          turn: -1,
          step: 0,
          phase: "deploy",
          ready: [false, false],
          winner: null,
          shots: [[], []],
          log: [],
          scans: [[], []],
        }
      : state;
  if (op !== "deal") {
    if (
      !s ||
      op !== "move" ||
      s.winner != null ||
      ![0, 1].includes(player) ||
      !move ||
      !act(s, player, move)
    )
      return { error: "move" };
    s.step++;
  }
  return {
    state: s,
    turn: s.turn,
    done: s.winner != null,
    views: [view(s, 0), view(s, 1)],
  };
};
// Use only the same contact information that a human receives.
module.exports.bot = (v) => {
  if (v.phase === "deploy") return { type: "ready" };
  const blocked = new Set(v.shots),
    wounds = new Set(
      v.hits.filter((i) => !v.contacts.some((a) => a?.includes(i))),
    );
  const weight = cells.map(() => Math.random());
  for (const i of wounds) blocked.delete(i);
  for (const report of v.scans) {
    const left =
      report.count - report.area.filter((i) => v.hits.includes(i)).length;
    for (const i of report.area) {
      if (!left && !wounds.has(i)) blocked.add(i);
      else weight[i] += left * 25;
    }
  }
  if (
    !wounds.size &&
    v.scans.length < 2 &&
    v.shots.length >= v.scans.length * 15
  ) {
    const centers = [26, 30, 33, 62, 66, 69, 110, 114, 117].filter((i) =>
      zone(i).every(
        (k) => !v.shots.includes(k) && !v.scans.some((r) => r.area.includes(k)),
      ),
    );
    if (centers.length)
      return {
        type: "scan",
        cell: centers[Math.floor(Math.random() * centers.length)],
      };
  }
  paths.forEach((options, j) => {
    if (v.contacts[j]) return;
    for (const a of options) {
      if (a.some((i) => blocked.has(i))) continue;
      const hits = a.filter((i) => wounds.has(i)).length;
      for (const i of a) weight[i] += 1 + (hits ? 100 * hits * hits : 0);
    }
  });
  const remaining = cells.filter(
    (i) => !v.shots.includes(i) && !blocked.has(i),
  );
  return {
    type: "fire",
    cell: remaining.sort((a, b) => weight[b] - weight[a])[0],
  };
};
