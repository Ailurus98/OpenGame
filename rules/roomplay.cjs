// Private ballots and simultaneous choices stay on the host until resolution.
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const rand = (n) => Math.floor(Math.random() * n);
const valid = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
function shuffled(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function mafia(s, p, m) {
  const now = Date.now(),
    host = p === 0,
    n = s.n;
  if (s.phase === "setup") {
    if (!host || m.type !== "deal") return false;
    const total = n - Number(m.moderator === true);
    if (total < 4 || !valid(m.mafia, 1, Math.floor((total - 1) / 2)))
      return false;
    const roles = Array(m.mafia).fill("Mafia");
    if (m.doctor) roles.push("Doctor");
    if (m.detective) roles.push("Detective");
    while (roles.length < total) roles.push("Citizen");
    s.roles = shuffled(roles);
    if (total < n) s.roles.unshift("Moderator");
    s.alive = s.roles.map((r) => r !== "Moderator");
    s.phase = "room";
    s.left = 120000;
    s.deadline = 0;
    s.period = "Discussion";
    return true;
  }
  if (
    m.type === "vote" &&
    m.ballot === s.ballot &&
    s.phase === "vote" &&
    s.alive[p] &&
    s.ballots[p] == null
  ) {
    if (
      m.target !== -1 &&
      (!valid(m.target, 0, n - 1) || !s.alive[m.target] || p === m.target)
    )
      return false;
    s.ballots[p] = m.target;
    if (s.ballots.some((x, i) => s.alive[i] && x == null)) return true;
    return tally(s);
  }
  if (!host) return false;
  if (m.type === "finish") {
    s.phase = "finished";
    s.deadline = 0;
    return true;
  }
  if (s.phase === "vote") {
    if (m.type === "close") return tally(s);
    if (m.type !== "cancel") return false;
    s.phase = "room";
    s.ballots = null;
    return true;
  }
  if (m.type === "open") {
    s.phase = "vote";
    s.ballot = (s.ballot || 0) + 1;
    s.ballots = Array(n).fill(null);
    s.tally = null;
    if (s.deadline) s.left = Math.max(0, s.deadline - now);
    s.deadline = 0;
    return true;
  }
  if (
    m.type === "toggle" &&
    valid(m.seat, 0, n - 1) &&
    s.roles[m.seat] !== "Moderator"
  ) {
    if (s.alive[m.seat] && s.alive.filter(Boolean).length <= 2) return false;
    s.alive[m.seat] = !s.alive[m.seat];
    return true;
  }
  if (
    m.type === "clock" &&
    valid(m.seconds, 10, 1800) &&
    ["Night", "Discussion"].includes(m.period)
  ) {
    s.period = m.period;
    s.left = m.seconds * 1000;
    s.deadline = now + s.left;
    return true;
  }
  if (m.type === "pause" && s.deadline) {
    s.left = Math.max(0, s.deadline - now);
    s.deadline = 0;
    return true;
  }
  if (m.type === "resume" && !s.deadline && s.left) {
    s.deadline = now + s.left;
    return true;
  }
  if (m.type === "extend") {
    s.left = Math.min(
      1800000,
      Math.max(0, s.deadline ? s.deadline - now : s.left) + 30000,
    );
    if (s.deadline) s.deadline = now + s.left;
    return true;
  }
  return false;
}
function tally(s) {
  s.tally = Array(s.n + 1).fill(0);
  for (const x of s.ballots) if (x != null) s.tally[x < 0 ? s.n : x]++;
  s.ballots = null;
  s.phase = "room";
  return true;
}
function mafiaView(s, i) {
  const v = { phase: s.phase, n: s.n };
  if (!s.roles) return v;
  Object.assign(v, {
    role: s.roles[i],
    ballot: s.ballot,
    moderator: s.roles[0] === "Moderator",
    alive: s.alive,
    period: s.period,
    deadline: s.deadline,
    left: s.left,
    tally: s.tally,
    cast: s.ballots?.filter((x) => x != null).length,
    voted: s.ballots?.[i] != null,
  });
  if (s.phase === "finished" || v.role === "Moderator") v.roster = s.roles;
  return v;
}
function newRound(s, id) {
  s.picks = Array(s.n).fill(null);
  if (id === "signal100") s.beacon = 10 + rand(81);
  if (id === "pulsegrid") {
    const available = s.charge.reduce((a, b) => a + Math.min(b, 3), 0);
    s.demand = Math.min(available, s.n + rand(Math.ceil(s.n * 0.8)));
  }
  if (id === "lasttrain") {
    const seats = Math.ceil(s.n / 2);
    s.cars = shuffled([
      { cap: 1, points: 6 + rand(3) },
      { cap: seats, points: 3 + rand(3) },
      { cap: s.n, points: 1 + rand(2) },
    ]);
  }
}
function challenge(s, id, p, m) {
  if (s.picks[p] != null || m.type !== "lock" || m.round !== s.round)
    return false;
  const max =
    id === "signal100"
      ? 100
      : id === "pulsegrid"
        ? Math.min(s.charge[p], 3)
        : 2;
  if (!valid(m.value, 0, max)) return false;
  s.picks[p] = m.value;
  if (s.picks.includes(null)) return true;
  const last = (s.last = { picks: s.picks, round: s.round });
  const sum = s.picks.reduce((a, b) => a + b, 0);
  if (id === "signal100") {
    last.beacon = s.beacon;
    last.target = (sum / s.n + s.beacon) / 2;
    const distances = s.picks.map((x) => Math.abs(x - last.target));
    last.gain = distances.map((d) =>
      d < Math.min(...distances) + 1e-8 ? 3 : d <= 5 ? 1 : 0,
    );
  } else if (id === "lasttrain") {
    last.cars = s.cars;
    last.gain = s.picks.map((x) =>
      s.picks.filter((y) => x === y).length <= s.cars[x].cap
        ? s.cars[x].points
        : 0,
    );
  } else {
    last.sum = sum;
    last.demand = s.demand;
    last.clear = sum === s.demand;
    if (last.clear) s.cleared++;
    s.charge = s.charge.map((c, j) => Math.min(6, c - s.picks[j] + 2));
  }
  if (last.gain) s.scores = s.scores.map((x, j) => x + last.gain[j]);
  if (s.round === 6) {
    s.phase = "finished";
    if (id !== "pulsegrid")
      s.winners = list(s.n, (i) => i).filter(
        (i) => s.scores[i] === Math.max(...s.scores),
      );
  } else {
    s.round++;
    newRound(s, id);
  }
  return true;
}
module.exports = ({ op, id, n, player, state, move }) => {
  const social = id === "mafia";
  const s = state || { phase: social ? "setup" : "play", n, step: 0 };
  if (op === "deal") {
    if (!social) {
      s.round = 1;
      if (id === "pulsegrid") {
        s.charge = Array(n).fill(5);
        s.cleared = 0;
      } else s.scores = Array(n).fill(0);
      newRound(s, id);
    }
  } else if (
    op === "tick" &&
    social &&
    s.deadline &&
    Date.now() >= s.deadline
  ) {
    s.deadline = 0;
    s.left = 0;
  } else if (
    op !== "move" ||
    !move ||
    s.phase === "finished" ||
    !valid(player, 0, n - 1) ||
    !(social ? mafia(s, player, move) : challenge(s, id, player, move))
  )
    return { error: "move" };
  s.step++;
  const views = list(n, (i) => {
    if (social) return mafiaView(s, i);
    const { picks, ...v } = s;
    return {
      ...v,
      locked: picks.filter((x) => x != null).length,
      mine: picks[i],
    };
  });
  return {
    state: s,
    turn: -1,
    done: s.phase === "finished",
    views,
    deadline: s.deadline || 0,
  };
};
module.exports.bot = (id, v, p) => {
  if (v.mine != null) return null;
  const value =
    id === "signal100"
      ? Math.min(
          100,
          Math.max(0, Math.round((v.beacon * 3 + 50) / 4) + rand(15) - 7),
        )
      : id === "pulsegrid"
        ? Math.min(
            v.charge[p],
            Math.floor(v.demand / v.n) + (p < v.demand % v.n ? 1 : 0),
          )
        : rand(3);
  return { type: "lock", round: v.round, value };
};
