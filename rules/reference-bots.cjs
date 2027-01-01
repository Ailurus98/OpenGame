// Test-only bots for pre-migration rule fixtures. Excluded from QuickJS.
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const best = (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0];
function align(id, v, p) {
  const b =
    id === "tictactoe"
      ? [0, 3, 6].map((k) => v.board.slice(k, k + 3))
      : v.board;
  const moves = [];
  for (let r = 0; r < b.length; r++)
    for (let c = 0; c < b[r].length; c++) {
      if (b[r][c] != null || (id === "connect4" && b[r + 1]?.[c] === null))
        continue;
      let score =
        Math.random() -
        Math.abs(c - b[r].length / 2) * 0.15 -
        Math.abs(r - b.length / 2) * 0.1;
      for (const [x, y] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ])
        for (const player of [p, 1 - p]) {
          let k = 1;
          for (const d of [-1, 1])
            for (let j = d; b[r + x * j]?.[c + y * j] === player; j += d) k++;
          score +=
            (k >= (id === "gomoku" ? 5 : id === "connect4" ? 4 : 3)
              ? 100000
              : 5 ** k) * (player === p ? 1 : 0.65);
        }
      moves.push({ score, row: r, col: c, cell: r * 3 + c });
    }
  return moves.sort((a, b) => b.score - a.score);
}
module.exports = function moves(id, v, p, n, g) {
  const h = v.myHand || v.hand,
    phase = v.phase,
    others = Array.from({ length: n }, (_, j) => j).filter((j) => j !== p);
  switch (id) {
    case "signal100":
    case "pulsegrid":
    case "lasttrain":
      return require("./roomplay.cjs").bot(id, v, p);
    case "tictactoe":
    case "gomoku":
    case "connect4":
      return align(id, v, p);
    case "go9":
      return phase === "scoring"
        ? v.accepted[p]
          ? null
          : { type: "accept" }
        : v.consecutivePasses || v.board.flat().filter(Boolean).length > 55
          ? { pass: true }
          : [
              ...v.board
                .flat()
                .flatMap((x, i) =>
                  x ? [] : [{ row: Math.floor(i / 9), col: i % 9 }],
                )
                .sort(() => Math.random() - 0.5),
              { pass: true },
            ];
    case "fleet":
      return v.ready[p] && v.phase === "deploy"
        ? null
        : require("./fleet.cjs").bot(v);
    case "superludo":
      if (!v.legalMoves.length) return { action: "roll" };
      return {
        action: "move",
        ...best(
          v.legalMoves,
          (m) =>
            m.capture.length * 60 +
            (m.end === 56 ? 90 : m.end === 0 ? 28 : m.end / 5) +
            (m.safe ? 11 : 0) -
            (m.boost ? 4 : 0) +
            Math.random(),
        ),
      };
    case "oldmaid":
      return { cardIndex: Math.floor(Math.random() * v.handSizes[v.target]) };
    case "numberbomb":
      return { guess: Math.floor((v.low + v.high) / 2) };
    case "cipher": {
      const target = pick(others.filter((j) => v.open[j].includes(false))),
        slot = v.open[target].indexOf(false);
      return {
        target,
        slot,
        guess:
          2 * Math.floor(Math.random() * 5) +
          Number(v.rows[target][slot] === "Odd"),
      };
    }
    case "bluff":
      return v.claim != null
        ? { type: pick(["challenge", "accept"]) }
        : { card: 0 };
    case "realm":
      return { card: 0, target: pick(others.filter((j) => v.health[j])) };
    case "prism": {
      const card = h.findIndex(
        (c) => c.suit === v.suit || c.rank === v.top.rank,
      );
      return card < 0 ? { type: "draw" } : { card };
    }
    case "runs": {
      for (let i = 0; i < h.length; i++)
        for (let j = i + 1; j < h.length; j++)
          for (let k = j + 1; k < h.length; k++) {
            const a = [h[i], h[j], h[k]],
              r = a.map((c) => c.rank),
              x = new Set(r).size,
              y = new Set(a.map((c) => c.suit)).size;
            if (
              (x === 1 && y === 3) ||
              (x === 3 && y === 1 && Math.max(...r) - Math.min(...r) === 2)
            )
              return { type: "lay", cards: [i, j, k] };
          }
      return { type: "draw" };
    }
    case "fuse":
      return v.value >= 5 && v.shields[p]
        ? { type: "shield" }
        : { add: v.value < 3 ? 2 : 1 };

    case "undercover":
      return phase === "clue"
        ? { type: "clue" }
        : v.ready[p]
          ? null
          : phase === "vote"
            ? { type: "vote", target: pick(others) }
            : { type: "ready" };
    case "truth":
      return { type: v.prompt ? "pass" : "truth" };
    case "quiz":
      return v.ready[p] ? null : { option: Math.floor(Math.random() * 4) };
    case "drawguess": {
      if (!v.word)
        return v.ink.length > 1
          ? { guess: pick(require("./party.cjs").sketch) }
          : null;
      const lines = require("./sketch.cjs")[v.word];
      if (v.ink.length < lines.length)
        return { type: "stroke", path: lines[v.ink.length] };
      return Math.random() < 0.055 ? { type: "skip" } : null;
    }
    case "merge":
      return ["down", "left", "right", "up"].map((direction) => ({
        direction,
      }));
    case "tray":
      return {
        stack: best(
          v.stacks.map((_, i) => i).filter((i) => v.stacks[i].length),
          (i) => v.tray.filter((t) => t === v.stacks[i].at(-1)).length,
        ),
      };
    case "orbit":
      return { direction: pick(["left", "right", "down"]) };
    case "snakebattle": {
      const head = v.snakes[p].body[0];
      if (!head) return null;
      const dirs = ["left", "right", "up", "down"];
      const safe = dirs.filter((d, i) => {
        const x = head.x + [-1, 1, 0, 0][i],
          y = head.y + [0, 0, -1, 1][i];
        return (
          x >= 0 &&
          x < v.width &&
          y >= 0 &&
          y < v.height &&
          !v.snakes.some((s) => s.body.some((t) => t.x === x && t.y === y))
        );
      });
      return {
        direction:
          safe.includes(v.snakes[p].direction) && Math.random() < 0.75
            ? v.snakes[p].direction
            : pick(safe) || "down",
      };
    }
    case "minesweeper": {
      if (!v.alive[p]) return null;
      const a = v.board.flatMap((r, row) =>
        r.flatMap((c, col) =>
          c.revealed ? [] : [{ action: "reveal", row, col }],
        ),
      );
      return best(a, ({ row, col }) => {
        let weight = Math.random();
        for (let y = row - 1; y <= row + 1; y++)
          for (let x = col - 1; x <= col + 1; x++) {
            const c = v.board[y]?.[x];
            if (c?.revealed) weight += 2 - c.adjacent;
          }
        return weight;
      });
    }
    case "sudoku": {
      const fill = () => {
        const options = [];
        v.board.forEach((r, row) =>
          r.forEach((c, col) => {
            if (c.value) return;
            const values = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
              (z) =>
                !v.board.some((a, i) =>
                  a.some(
                    (b, j) =>
                      b.value === z &&
                      (row === i ||
                        col === j ||
                        (Math.floor(row / 3) === Math.floor(i / 3) &&
                          Math.floor(col / 3) === Math.floor(j / 3))),
                  ),
                ),
            );
            options.push({ row, col, values });
          }),
        );
        if (!options.length) return true;
        const { row, col, values } = best(options, (a) => -a.values.length);
        for (const val of values) {
          v.board[row][col].value = val;
          if (fill()) return { row, col, val };
          v.board[row][col].value = 0;
        }
        return null;
      };
      return fill();
    }
  }
};
