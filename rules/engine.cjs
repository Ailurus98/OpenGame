const city = require("./city.cjs");
const multi = new Set(["minesweeper", "sudoku", "snakebattle", "werewolf"]);
const timed = new Set(["werewolf", "liarsdice", "blackjack"]);
function project(g, s, i, id) {
  const view = { ...(g.playerView ? g.playerView(s, i) : s) };
  // Never forward host bookkeeping or hidden piles, even on a terminal view.
  for (const k in view) if (k.startsWith("_")) delete view[k];
  for (const k of [
    "deck",
    "shoe",
    "solution",
    "mines",
    "playerSubmissions",
    "moveHistory",
    "revealedBoards",
  ])
    delete view[k];
  if (id === "doudizhu") delete view.board;
  if (view.hands && id !== "blackjack") {
    view.handSizes = view.hands.map((h) => h?.length || 0);
    view.myHand = view.hands[i];
    delete view.hands;
  }
  if (id === "blackjack") {
    view.hands = view.hands.map((h, j) => (i === j ? h : []));
    view.handTotals = view.handTotals.map((h, j) => (i === j ? h : null));
  }
  if (id === "oldmaid") view.target = g.drawTarget(s, s.currentPlayer);
  if (id === "mahjong-sichuan" && s.phase === "over") view.winners = s.winners;
  if (id === "werewolf") view.pending = g.getPendingActors(s).includes(i);
  if (id === "sudoku" || id === "snakebattle" || id === "minesweeper")
    view.currentPlayer = -1;
  return view;
}
function advance(raw) {
  const q = JSON.parse(raw);
  if (q.op === "bot") return require("./bots.cjs")(q, advance);
  const { id, n, player, move, state, op } = q;
  if (id === "teamchess" || id === "superludo") return require("./four.cjs")(q);
  if (id === "city") {
    const s = state || {
      n,
      step: 0,
      turn: 0,
      winner: null,
      scores: Array(n).fill(0),
    };
    if (op === "deal") city.deal(s);
    else {
      if (op !== "move" || s.turn !== player) return { error: "turn" };
      const error = city.move(s, player, move);
      if (error) return { error };
    }
    return {
      state: s,
      turn: s.turn,
      done: s.winner !== null,
      views: Array(n).fill(city.view(s)),
    };
  }
  // Node tests still exercise the original implementations as references.
  // esbuild removes this entire branch from the embedded host.
  if (typeof OPENGAME_EMBEDDED === "undefined") {
    if (["mafia", "signal100", "pulsegrid", "lasttrain"].includes(id))
      return require("./roomplay.cjs")(q);
    if (id === "fleet") return require("./fleet.cjs")(q);
    if (!rules[id]) return require("./original.cjs")(q);
  }
  const g = rules[id];
  if (!g) return { error: "unknown" };
  let s = state;
  if (op === "deal") {
    s = g.createState();
    Object.assign(s, {
      _lang: "en",
      _playerCount: n,
      _options: {
        turnTime: 0,
        gdLength: 4,
        gdTurnTime: 0,
        totalRounds: 1,
        rounds: id === "blackjack" ? 5 : 1,
        bidMode: "score",
        sheriff: false,
      },
    });
    g.initGame?.(s, n);
  } else {
    if (id === "mahjong-sichuan")
      s.voidSuit = s.voidSuit.map((v) => v ?? undefined);
    if (op === "tick") {
      if (id === "snakebattle") g.tick(s);
      else if (timed.has(id)) g.onTimeout(s);
    } else {
      if (!move || typeof move !== "object" || Array.isArray(move))
        return { error: "move" };
      if (id === "werewolf" && move.type === "chat") return { error: "move" };
      if (
        move.cards &&
        (!Array.isArray(move.cards) ||
          new Set(move.cards).size !== move.cards.length)
      )
        return { error: "cards" };
      if (
        id === "snakebattle" &&
        !["left", "right", "up", "down"].includes(move.direction)
      )
        return { error: "direction" };
      const error = g.handleMove(move, s, player);
      if (error && error !== "su_wrong") return { error };
    }
  }
  const done = s.winner != null || s.phase === "over";
  // OpenGame reserves -1 for draws and -2 for a loss without a winning seat.
  if (done && id === "blackjack") {
    const high = Math.max(...s.chips);
    if (high === 0) s.winner = -2;
    else if (s.chips.indexOf(high) !== s.chips.lastIndexOf(high)) s.winner = -1;
  }
  if (n === 1 && s.winner === -1 && (id === "numberbomb" || id === "sudoku"))
    s.winner = -2;
  const turn =
    multi.has(id) || s.phase === "passing"
      ? -1
      : (g.getCurrentActor?.(s) ?? s.currentPlayer ?? -1);
  const views = Array.from({ length: n }, (_, i) => project(g, s, i, id));
  return {
    state: s,
    turn,
    done,
    views,
    deadline: timed.has(id) ? g.getPhaseDeadline(s) || 0 : 0,
  };
}
module.exports = (raw) => JSON.stringify(advance(raw));
