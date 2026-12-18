const random = (n) => Math.floor(Math.random() * n);
const spawn = (b) => {
  const empty = b.flatMap((v, i) => (v ? [] : [i]));
  if (empty.length) b[empty[random(empty.length)]] = random(10) ? 2 : 4;
};
function raceDeal(s, id, n) {
  s.race = true;
  s.turn = -1;
  const source = Array.from({ length: 42 }, (_, i) => i % 7);
  for (let i = 41; i > 0; i--) {
    const j = random(i + 1);
    [source[i], source[j]] = [source[j], source[i]];
  }
  s.games = s.scores.map(() => {
    if (id === "tray")
      return {
        stacks: Array.from({ length: 7 }, (_, i) =>
          source.slice(i * 6, i * 6 + 6),
        ),
        tray: [],
      };
    if (id === "merge") {
      let board = Array(16).fill(0);
      spawn(board);
      spawn(board);
      return { board };
    }
    return { board: Array(48).fill(0), x: 2, y: 0, orb: 1 + random(4) };
  });
}
function slide(g, dir) {
  const b = g.board;
  let points = 0;
  const before = b.join();
  for (let line = 0; line < 4; line++) {
    const cells = Array.from({ length: 4 }, (_, i) =>
      ["up", "down"].includes(dir) ? line + i * 4 : line * 4 + i,
    );
    if (["right", "down"].includes(dir)) cells.reverse();
    const vals = cells.map((i) => b[i]).filter(Boolean),
      out = [];
    for (let k = 0; k < vals.length; k++) {
      if (vals[k] === vals[k + 1]) {
        points += vals[k] * 2;
        out.push(vals[k] * 2);
        k++;
      } else out.push(vals[k]);
    }
    cells.forEach((i, k) => (b[i] = out[k] || 0));
  }
  if (before === b.join()) return -1;
  spawn(b);
  g.out = b.every(
    (x, i) => x && x !== b[i + 4] && (i % 4 === 3 || x !== b[i + 1]),
  );
  return points;
}
function fall(g, drop) {
  const b = g.board;
  const blocked = () => g.y === 7 || b[g.x + (g.y + 1) * 6];
  if (!blocked()) {
    g.y++;
    if (!drop) return 0;
    while (!blocked()) g.y++;
  }
  const cell = g.x + g.y * 6;
  b[cell] = g.orb;
  const group = new Set([cell]);
  for (const i of group) {
    for (const j of [
      i - 6,
      i + 6,
      i % 6 ? i - 1 : -1,
      i % 6 === 5 ? -1 : i + 1,
    ])
      if (b[j] === g.orb) group.add(j);
  }
  let points = drop ? 1 : 0;
  if (group.size >= 3) {
    points += group.size * 3;
    for (const j of group) b[j] = 0;
    for (let x = 0; x < 6; x++) {
      const col = b.filter((v, i) => v && i % 6 === x);
      for (let y = 7; y >= 0; y--) b[y * 6 + x] = col.pop() || 0;
    }
  }
  g.x = 2;
  g.y = 0;
  g.orb = random(4) + 1;
  g.out = !!b[2];
  return points;
}
function raceMove(s, id, p, m, score) {
  const g = s.games[p];
  if (g?.out) return "move";
  if (id === "merge") {
    if (!["left", "right", "up", "down"].includes(m.direction)) return "move";
    const points = slide(g, m.direction);
    if (points < 0) return "move";
    s.scores[p] += points;
    if (Math.max(...g.board) >= 2048) s.winner = p;
  } else if (id === "tray") {
    if (!Number.isInteger(m.stack) || !g.stacks[m.stack]?.length) return "move";
    const a = g.stacks[m.stack].pop();
    g.tray.push(a);
    g.tray.sort();
    if (g.tray.filter((t) => t === a).length === 3) {
      g.tray = g.tray.filter((t) => t !== a);
      s.scores[p] += 3;
    }
    if (s.scores[p] === 42) s.winner = p;
    g.out = g.tray.length === 7;
  } else if (p === -1) {
    s.games.forEach((game, i) => {
      if (!game.out) s.scores[i] += fall(game, false);
    });
  } else if (m.direction === "down") s.scores[p] += fall(g, true);
  else {
    const x =
      g.x + (m.direction === "left" ? -1 : m.direction === "right" ? 1 : 0);
    if (x < 0 || x >= 6 || x === g.x || g.board[x + 6 * g.y]) return "move";
    g.x = x;
  }
  if (id === "orbit" && Math.max(...s.scores) >= 60) score(s);
  if (s.games.every((x) => x.out))
    s.winner = s.n === 1 ? -2 : (score(s), s.winner);
  else if (
    id === "orbit" &&
    s.n > 1 &&
    s.games.filter((x) => !x.out).length === 1
  )
    s.winner = s.games.findIndex((x) => !x.out);
}
module.exports = { raceDeal, raceMove, raceView: (s, p) => s.games[p] };
