const pick = (a) => a[Math.floor(Math.random() * a.length)];
const best = (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0];
function city(v, p) {
  const own = v.lots.filter((t) => t.owner === p),
    cash = v.scores[p];
  const choose = (type, l) => ({ type, i: l.i });
  const reserve = Math.min(
    300,
    55 +
      Math.max(
        0,
        ...v.lots
          .filter((l) => l.owner >= 0 && l.owner !== p)
          .map((l) => l.rent),
      ) *
        0.65,
  );
  const value = (l, player = p) => {
    const group = v.lots.filter((t) => t.group === l.group && t.i !== l.i);
    const allies = group.filter((t) => t.owner === player).length;
    const full = group.length && allies === group.length;
    const block =
      group.length &&
      group[0].owner >= 0 &&
      group[0].owner !== player &&
      group.every((t) => t.owner === group[0].owner);
    return Math.round(
      l.price * (1.04 + (full ? 0.88 : 0.19 * allies) + (block ? 0.24 : 0)) +
        (l.group === 9 ? allies * 32 : 0),
    );
  };
  const a = v.offer;
  if (a) {
    const l = v.lots[a.i],
      swap = v.lots[a.swap];
    if (a.revised)
      return {
        type:
          cash - a.price >= reserve * 0.4 &&
          a.price + (swap ? value(swap) : 0) <= value(l) * 1.12
            ? "accept"
            : "decline",
      };
    const ask = Math.ceil(
      Math.max(value(l) * 1.08, value(l, a.from) * 0.78) -
        (swap ? value(swap) : 0),
    );
    if (a.price >= ask) return { type: "accept" };
    return ask <= v.scores[a.from] && a.price >= ask * 0.5
      ? { type: "counter", price: ask }
      : { type: "decline" };
  }
  if (v.phase === "event") return { type: "resolve" };
  if (v.phase === "buy") {
    const l = v.lots[v.position[p]];
    return {
      type:
        cash >= l.price + reserve * (value(l) > l.price * 1.6 ? 0.15 : 0.7)
          ? "buy"
          : "auction",
    };
  }
  if (v.auction) {
    const max = Math.min(cash - reserve * 0.45, value(v.lots[v.auction.i]));
    const room = max - v.auction.bid;
    return room >= 10
      ? { type: "bid", raise: room > 130 ? 50 : room > 60 ? 30 : 10 }
      : { type: "fold" };
  }
  if (v.phase === "debt") {
    const t = best(
      own.filter((l) => l.free || l.sell),
      (l) => (l.sell ? -l.rent : -l.rent / l.price - (l.set ? 20 : 0)),
    );
    return t ? choose(t.sell ? "sell" : "mortgage", t) : { type: "bankrupt" };
  }
  if (v.held[p] && (v.permits[p] || cash > reserve + 110))
    return { type: "release" };
  const build = best(
    own.filter((t) => t.build && cash >= t.cost + reserve),
    (t) => (t.rents[t.level + 2] - t.rent) / t.cost,
  );
  if (build) return choose("develop", build);
  const loan = own.find((l) => l.loan && cash >= reserve + l.price / 2 + 15);
  if (loan) return choose("redeem", loan);
  const target = best(
    v.lots.filter(
      (l) =>
        l.free &&
        l.owner !== p &&
        v.round - (v.declines[p + "-" + l.owner] ?? -10) >= 5 &&
        own.some((o) => o.group === l.group) &&
        !l.set &&
        value(l) > value(l, l.owner),
    ),
    (l) => value(l) - l.price,
  );
  if (target && !v.traded) {
    const swap = own.find(
      (l) =>
        l.free &&
        !l.set &&
        l.group !== target.group &&
        value(l, target.owner) > value(l),
    );
    const price = Math.max(
      0,
      Math.ceil(value(target) * 0.79 - (swap ? value(swap) : 0)),
    );
    if (cash >= price + reserve)
      return { type: "offer", i: target.i, price, swap: swap?.i };
  }
  return { type: "roll" };
}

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
function moves(id, v, p, n, g) {
  const h = v.myHand || v.hand,
    phase = v.phase,
    others = Array.from({ length: n }, (_, j) => j).filter((j) => j !== p);
  switch (id) {
    case "signal100":
    case "pulsegrid":
    case "lasttrain":
      return require("./roomplay.cjs").bot(id, v, p);
    case "city":
      return city(v, p);
    case "tictactoe":
    case "gomoku":
    case "connect4":
      return align(id, v, p);
    case "chess":

    case "checkers":
    case "reversi":
      return (
        best(
          v.legalMoves,
          (m) =>
            Math.random() +
            (m.flips?.length || 0) +
            (v.board[m.to?.row ?? m.toRow]?.[m.to?.col ?? m.toCol] ? 3 : 0),
        ) || { pass: true }
      );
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
    case "texas": {
      const cards = [...v.holeCards, ...v.communityCards];
      const pair = v.holeCards.some((c) =>
        cards.some((t) => t.id !== c.id && t.rank === c.rank),
      );
      const high = v.holeCards.some((c) => ["A", "K", "Q"].includes(c.rank));
      const flush = v.holeCards.some(
        (c) => cards.filter((t) => t.suit === c.suit).length >= 5,
      );
      const cost = v.currentBet - v.bets[p],
        raise =
          (pair || flush || Math.random() < 0.07) &&
          cost < 80 &&
          Math.random() < 0.45;
      return [
        raise
          ? {
              action: "raise",
              amount: v.currentBet + Math.max(40, v.lastRaise),
            }
          : null,
        { action: "check" },
        cost > v.pot * 0.28 && !pair && !flush && !high
          ? { action: "fold" }
          : null,
        { action: "call" },
        { action: "fold" },
      ];
    }
    case "doudizhu":
    case "guandan":
    case "paodekuai":
    case "bigtwo": {
      if (phase === "roundEnd") return { action: "next_round" };
      if (phase === "bidding") return { score: 3 };
      const partial = {
        ...v,
        _playerCount: n,
        hands: v.handSizes.map((_, j) => (j === p ? h : [])),
      };
      let first;
      try {
        first = (g.timeoutMove || g.botFallback)(partial, p);
      } catch {}
      return [first, ...h.map((c) => ({ cards: [c.id] })), { cards: [] }];
    }
    case "hearts":
      return phase === "passing" && v.myPassCards ? null : { pass: true };
    case "mahjong-sichuan":
    case "mahjong-cantonese":
      if (phase === "void") return { type: "void", suit: "wan" };
      if (phase === "claim") return [{ type: "win" }, { type: "pass" }];
      return [
        { type: "win" },
        {
          type: "discard",
          tileId: (h.find((t) => t.k === v.voidSuit?.[p]) || h[0]).id,
        },
      ];
    case "blackjack":
      return phase === "bet"
        ? v.bets[p]
          ? null
          : { type: "bet", amount: Math.min(25, v.chips[p]) }
        : phase === "settle"
          ? null
          : { type: v.handTotals[p].total < 17 ? "hit" : "stand" };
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
    case "teamchess": {
      const points = { K: 0, Q: 9, N: 3, B: 3, R: 5, P: 1 };
      const ranked = v.legalMoves.map((m) => ({
        m,
        value:
          Math.random() * 2 +
          require("./four.cjs").tactics(v, m) +
          (m.promote ? 10 : 0) +
          (m.rook != null ? 4 : 0) +
          (v.board[m.to] ? points[v.board[m.to].k] * 4 : 0) +
          (v.board[m.from].k === "P" ? 0.6 : 0) -
          0.1 *
            (Math.abs((m.to % 14) - 6.5) +
              Math.abs(Math.floor(m.to / 14) - 6.5)),
      }));
      return best(ranked, (a) => a.value)?.m;
    }
    case "liarsdice":
      return phase === "reveal"
        ? null
        : v.currentBid
          ? { type: "challenge" }
          : { type: "bid", qty: 2, face: pick(v.dice[p]) };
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

    case "werewolf": {
      const live = others.filter((i) => v.alive[i]);
      if (!v.pending) return null;
      if (phase === "discuss") return { type: "ready" };
      if (phase === "speech") return { type: "end_speech" };
      if (!v.pending) return null;
      if (phase === "night_wolf")
        return {
          type: v.myRole === "wolf" ? "kill" : "check",
          target: pick(live.filter((j) => v.roles[j] !== "wolf")),
        };
      if (phase === "night_witch") return { type: "witch" };
      return [
        {
          type: phase === "hunter" ? "shoot" : phase,
          target: pick(v.voteCandidates || live),
        },
        { type: phase, target: -1 },
      ];
    }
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
    case "pool":
    case "snooker":
      return rules.pool.botFallback(v, p);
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
}
module.exports = (q, advance) => {
  const { id, n, turn, views, bots } = q;
  for (const p of bots) {
    if (turn >= 0 && turn !== p && id !== "drawguess") continue;
    const v = views[p];
    if (!v || v.out === true) continue;
    const choices = moves(id, v, p, n, rules[id]);
    for (const move of Array.isArray(choices) ? choices : [choices]) {
      if (!move) continue;
      if (
        !["pool", "snooker"].includes(id) &&
        advance(
          JSON.stringify({ ...q, views: null, op: "move", player: p, move }),
        ).error
      )
        continue;
      return { p, move };
    }
  }
  return {};
};
