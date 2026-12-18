const city = require("./city.cjs");
// OpenGame originals. Only explicit seat projections are delivered to browsers.
const { raceDeal, raceMove, raceView } = require("./races.cjs");
const { partyDeal, partyMove, partyView } = require("./party.cjs");
const rand = (n) => Math.floor(Math.random() * n);
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const digits = () => shuffle(list(10, (i) => i));
const score = (s) => {
  const high = Math.max(...s.scores);
  s.winner =
    s.scores.filter((x) => x === high).length === 1
      ? s.scores.indexOf(high)
      : -1;
};
const deck = () =>
  shuffle(
    list(72, (i) => ({ id: i, suit: Math.floor(i / 9) % 4, rank: i % 9 })),
  );
function deal(s, id, n) {
  s.scores = list(n, () => 0);
  if (["tray", "merge", "orbit"].includes(id)) return raceDeal(s, id, n);
  if (["undercover", "drawguess", "truth", "quiz"].includes(id))
    return partyDeal(s, id, n);

  if (id === "cipher") {
    s.rows = list(n, () =>
      digits()
        .slice(0, 3)
        .sort((a, b) => a - b),
    );
    s.open = list(n, () => [false, false, false]);
  }
  if (["runs", "prism", "bluff", "realm"].includes(id)) {
    s.deck = deck();
    s.hands = list(n, () => s.deck.splice(0, id === "runs" ? 8 : 5));
    s.piles = [];
    s.top = s.deck.pop();
    s.suit = s.top.suit;
    s.health = list(n, () => 5);
    s.guard = list(n, () => 0);
    s.rank = rand(3);
  }
  if (id === "city") city.deal(s);
  if (id === "fuse") {
    s.hearts = list(n, () => 2);
    s.shields = list(n, () => 1);
    s.wire = 3 + rand(8);
    s.value = 0;
  }
}
function fits(tiles) {
  if (tiles.length < 3) return false;
  if (tiles.every((t) => t.rank === tiles[0].rank))
    return new Set(tiles.map((t) => t.suit)).size === tiles.length;
  return (
    tiles.every((t) => t.suit === tiles[0].suit) &&
    tiles
      .map((t) => t.rank)
      .sort((a, b) => a - b)
      .every((v, i, a) => !i || v === a[i - 1] + 1)
  );
}
function move(s, id, n, p, m) {
  if (["tray", "merge", "orbit"].includes(id))
    return raceMove(s, id, p, m, score);
  if (["undercover", "drawguess", "truth", "quiz"].includes(id))
    return partyMove(s, id, p, m, score);
  if (p !== s.turn) return "turn";
  const { type, target, card } = m;
  const valid = (i, a) => Number.isInteger(i) && i >= 0 && i < a.length;
  const rival = valid(target, s.scores) && target !== p;
  const hand = s.hands?.[p],
    c = hand?.[card];
  let next = (p + 1) % n;
  switch (id) {
    case "cipher": {
      if (
        !rival ||
        !valid(m.slot, s.rows[target]) ||
        s.open[target][m.slot] ||
        !Number.isInteger(m.guess) ||
        m.guess < 0 ||
        m.guess > 9
      )
        return "move";
      const hit = s.rows[target][m.slot] === m.guess;
      if (hit) s.open[target][m.slot] = true;
      s.scores[p] += hit ? 2 : -1;
      s.note =
        "P" +
        (p + 1) +
        " guessed " +
        m.guess +
        (hit ? " correctly!" : " incorrectly.");
      if (s.open.flat().every(Boolean)) score(s);
      else if (
        s.open.filter((row) => row.includes(false)).length === 1 &&
        s.open[next].includes(false)
      )
        next = (next + 1) % n;
      break;
    }
    case "runs": {
      if (type === "draw") {
        if (s.deck.length) {
          hand.push(s.deck.pop());
          s.pass = 0;
        } else if ((s.pass = (s.pass || 0) + 1) === n) {
          s.scores = s.hands.map((h) => -h.length);
          score(s);
        }
      } else {
        const ids = m.cards;
        if (
          !Array.isArray(ids) ||
          !ids.length ||
          ids.some((i) => !valid(i, hand)) ||
          new Set(ids).size !== ids.length
        )
          return "cards";
        const tiles = ids.map((i) => hand[i]);
        if (type === "lay" && fits(tiles))
          s.piles.push(tiles.sort((a, b) => a.rank - b.rank));
        else if (
          type === "extend" &&
          ids.length === 1 &&
          valid(target, s.piles) &&
          fits([...s.piles[target], ...tiles])
        ) {
          s.piles[target].push(...tiles);
          s.piles[target].sort((a, b) => a.rank - b.rank);
        } else return "cards";
        s.hands[p] = hand.filter((_, i) => !ids.includes(i));
        s.pass = 0;
        if (!s.hands[p].length) s.winner = p;
      }
      break;
    }
    case "prism":
      if (type === "draw") {
        if (!s.deck.length) {
          if (!s.piles.length) {
            if (++s.passes >= n) {
              s.scores = s.hands.map((h) => -h.length);
              score(s);
            }
          } else {
            s.deck = shuffle(s.piles);
            s.piles = [];
          }
        }
        if (s.deck.length) hand.push(s.deck.pop());
      } else {
        if (!valid(card, hand) || (c.rank !== s.top.rank && c.suit !== s.suit))
          return "cards";
        s.piles.push(s.top);
        s.top = hand.splice(card, 1)[0];
        s.passes = 0;
        s.plays = (s.plays || 0) + 1;
        s.suit = (c.suit + Number(s.plays % 3 === 0)) % 4;
        if (!c.rank) next = p;
        if (!hand.length) s.winner = p;
      }
      break;
    case "bluff":
      if (s.claim) {
        if (!["accept", "challenge"].includes(type)) return "move";
        const last = s.claim.player,
          truth = s.claim.value === s.rank;
        s.note =
          type === "accept"
            ? "Claim accepted."
            : "Claim was " + (truth ? "true." : "false.");
        if (type === "challenge") {
          const loser = truth ? p : last,
            win = truth ? last : p;
          s.scores[win]++;
          if (s.scores[win] >= 3) s.winner = win;
          s.hands[loser].push(...deck().slice(0, 2));
        }
        if (!s.hands[last].length) s.winner = last;
        s.rank = (s.rank + 1) % 3;
        s.claim = null;
        next = p;
      } else {
        if (!valid(card, hand)) return "cards";
        s.claim = { player: p, value: hand.splice(card, 1)[0].rank % 3 };
      }
      break;
    case "realm": {
      if (!valid(card, hand)) return "cards";
      const kind = c.rank % 3;
      if (kind !== 1 && (!rival || s.health[target] === 0)) return "move";
      if (kind === 1) s.guard[p] = Math.min(4, s.guard[p] + 2);
      else if (kind === 2) s.health[target]--;
      else {
        const hit = Math.min(2, s.guard[target]);
        s.guard[target] -= hit;
        s.health[target] = Math.max(0, s.health[target] - 2 + hit);
      }
      hand[card] = deck()[0];
      if (s.health.filter((h) => h > 0).length === 1) s.winner = p;
      while (!s.health[next]) next = (next + 1) % n;
      break;
    }
    case "city":
      return city.move(s, p, m);
    case "fuse": {
      if (type === "shield" && s.shields[p]) {
        s.shields[p] = 0;
        s.wire = 3 + rand(8);
        s.value = 0;
        s.note = "Shield used. Meter reset.";
      } else if (m.add === 1 || m.add === 2) {
        s.value += m.add;
        s.note = "P" + (p + 1) + " added " + m.add;
        if (s.value >= s.wire) {
          s.note = "Tripped at " + s.wire + "! P" + (p + 1) + " lost a heart.";
          s.hearts[p]--;
          s.wire = 3 + rand(8);
          s.value = 0;
        }
      } else return "move";
      while (!s.hearts[next]) next = (next + 1) % n;
      if (s.hearts.filter(Boolean).length === 1) s.winner = next;
      break;
    }
    default:
      return "move";
  }
  s.step++;
  s.turn = next;
}
function view(s, id, p) {
  const v = {
    turn: s.turn,
    step: s.step,
    scores: s.scores,
    winner: s.winner,
    note: s.note,
  };
  if (s.race) return { ...v, ...raceView(s, p) };
  if (s.party) return { ...v, ...partyView(s, id, p) };
  if (id === "cipher")
    return {
      ...v,
      open: s.open,
      rows: s.rows.map((r, i) =>
        r.map((t, j) => (s.open[i][j] || i === p ? t : t % 2 ? "Odd" : "Even")),
      ),
    };
  if (id === "city") return city.view(s);
  if (id === "fuse")
    return { ...v, hearts: s.hearts, shields: s.shields, value: s.value };
  return {
    ...v,
    hand: s.hands[p],
    counts: s.hands.map((h) => h.length),
    top: s.top,
    suit: s.suit,
    plays: s.plays || 0,
    remaining: s.deck.length,
    piles: id === "runs" ? s.piles : undefined,
    rank: s.rank,
    claim: s.claim?.player,
    health: s.health,
    guard: s.guard,
  };
}
module.exports = ({ id, n, op, state, player, move: m, bots }) => {
  const s = state || { bots, n, step: 0, turn: 0, winner: null, passes: 0 };
  if (op === "deal") deal(s, id, n);
  else {
    if (op === "tick" && id !== "orbit") return { error: "move" };
    const error = move(s, id, n, op === "tick" ? -1 : player, m || {});
    if (error) return { error };
  }
  return {
    state: s,
    turn: s.turn,
    done: s.winner !== null,
    views: list(n, (i) => view(s, id, i)),
  };
};
