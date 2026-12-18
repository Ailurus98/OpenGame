// Harbor City. Only public information leaves view(). Prices are integer credits.
const places = require("./places.json");
const families = [
  [1, 2],
  [4, 5],
  [7, 8],
  [11, 12, 13],
  [15, 16],
  [18, 19],
  [21, 22, 23],
  [25, 26, 27],
  [29, 30, 31],
  [6, 10, 14, 28],
  [20],
];
const districts = [
  "Portugal",
  "Spain",
  "Italy",
  "India",
  "Japan",
  "Australia",
  "Canada",
  "United Kingdom",
  "United States",
  "Transit",
  "Utilities",
];
const bulletin = [
  ["Singapore storm", "Pay 20 per floor for storm damage."],
  ["Milan opening night", "Collect 35 for each active district you own."],
  ["Port of Singapore", "Keep a permit to bypass Customs once."],
  ["Panama inspection", "Report to Customs. No port income."],
  ["London express", "Advance to the next transit stop."],
  ["Kyoto arts award", "Receive 140 from the city."],
  ["Jaipur festival cleanup", "Pay 85 for sanitation."],
  ["Rebate", "Receive 90 in property tax credits."],
  ["Singapore regatta", "Advance to Port and collect 180."],
  ["Building code", "Pay 25 per developed site."],
  ["Mumbai film crew", "Collect 30 per unmortgaged lot."],
  ["Breakwater fund", "Pay 110 toward flood defenses."],
];
const shuffle = () => {
  const a = bulletin.map((_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function deal(s) {
  const seats = (val) => s.scores.map(() => val);
  s.scores.fill(950);
  Object.assign(s, {
    position: seats(0),
    out: seats(false),
    permits: seats(0),
    held: seats(false),
    income: seats(0),
    paid: seats(0),
    laps: seats(0),
    phase: "roll",
    history: [],
    round: 1,
    limit: 32,
    rolls: 0,
    chain: 0,
    stock: 36,
    declines: {},
    timeline: [s.scores.slice()],
    deck: shuffle(),
    lots: places.map(({ name, area }, i) => {
      const group = families.findIndex((f) => f.includes(i)),
        street = group >= 0 && group < 9;
      const price = street
        ? 80 + families.slice(0, 9).flat().indexOf(i) * 10
        : group === 9
          ? 180
          : group === 10
            ? 150
            : 0;
      return {
        name,
        area,
        i,
        group,
        street,
        zone: districts[group] || "Civic",
        price,
        owner: -1,
        level: 0,
        loan: false,
        cost: street ? 50 + 10 * group : 0,
      };
    }),
  });
}
const family = (s, l) => (families[l.group] || []).map((i) => s.lots[i]);
const complete = (s, l) =>
  l.street &&
  l.owner >= 0 &&
  family(s, l).every((t) => t.owner === l.owner && !t.loan);
const balanced = (s, l, dir) =>
  family(s, l).every((t) => dir * (l.level - t.level) <= 0);
const tradable = (s, l) =>
  l?.owner >= 0 && !l.loan && !family(s, l).some((t) => t.level);
const scale = (l) =>
  [1, 2, 4, 7, 11, 16].map((x) => Math.ceil(l.price / 7) * x);
function rent(s, l) {
  if (l.loan || !l.price) return 0;
  if (l.group === 9)
    return [24, 48, 96, 192][
      l.owner < 0
        ? 0
        : family(s, l).filter((t) => t.owner === l.owner && !t.loan).length - 1
    ];
  if (l.group === 10) return (s.dice?.reduce((a, b) => a + b, 0) || 7) * 7;
  return scale(l)[l.level ? l.level + 1 : complete(s, l) ? 1 : 0];
}
const worth = (s, p) =>
  s.scores[p] +
  s.lots.reduce(
    (total, t) =>
      total +
      (t.owner === p ? t.price * (t.loan ? 0.5 : 1) + t.cost * t.level : 0),
    0,
  );
function view(s) {
  const { deck, ...pub } = s;
  return {
    ...pub,
    remaining: deck.length,
    lots: s.lots.map((l) => ({
      ...l,
      rent: rent(s, l),
      rents: scale(l),
      set: complete(s, l),
      free: tradable(s, l),
      build: complete(s, l) && s.stock > 0 && l.level < 4 && balanced(s, l, 1),
      sell: l.level > 0 && balanced(s, l, -1),
    })),
    worth: s.scores.map((_, p) => worth(s, p)),
  };
}
function move(s, p, m) {
  const { type, i } = m,
    l = Number.isInteger(i) ? s.lots[i] : null,
    cash = s.scores;
  const log = (text, player = p) => {
    s.note = "P" + (player + 1) + " · " + text;
    s.history.unshift(s.note);
    s.history.length = Math.min(32, s.history.length);
  };
  const next = (j) => {
    do {
      j = (j + 1) % s.n;
    } while (s.out[j]);
    return j;
  };
  function end() {
    const actor = s.turn;
    s.phase = "roll";
    delete s.creditor;
    if (s.extra && !s.out[actor]) {
      s.extra = false;
      log("Doubles · roll again", actor);
      return;
    }
    s.extra = false;
    if (!s.limit && s.round > 32 && !s.out[actor] && !s.billed) {
      const levy = 15 * (s.round - 32);
      s.billed = true;
      cash[actor] -= levy;
      log("Harbor levy · −" + levy, actor);
      if (cash[actor] < 0) {
        s.phase = "debt";
        return;
      }
    }
    s.billed = false;
    s.chain = 0;
    s.traded = false;
    s.step++;
    s.turn = next(actor);
    if (s.turn <= actor) {
      s.round++;
      s.timeline.push(cash.map((_, j) => (s.out[j] ? 0 : worth(s, j))));
      if (s.timeline.length > 64) s.timeline.shift();
    }
    if (
      (s.limit && s.round > s.limit) ||
      s.out.filter((x) => !x).length === 1
    ) {
      s.round = Math.min(s.round, s.limit || s.round);
      const values = cash.map((_, j) => (s.out[j] ? -1 : worth(s, j)));
      const best = Math.max(...values);
      s.winner =
        values.filter((x) => x === best).length === 1
          ? values.indexOf(best)
          : -1;
      s.phase = "finished";
    }
  }
  if (s.phase === "trade") {
    const a = s.offer;
    if (
      type === "counter" &&
      !a.revised &&
      Number.isInteger(m.price) &&
      m.price >= 0 &&
      m.price <= cash[a.from] &&
      (m.price || a.swap != null)
    ) {
      a.price = m.price;
      a.revised = true;
      s.turn = a.from;
      log("Countered at " + m.price);
      return;
    }
    if (type === "accept") {
      s.lots[a.i].owner = a.from;
      if (a.swap != null) s.lots[a.swap].owner = a.to;
      cash[a.to] += a.price;
      cash[a.from] -= a.price;
    } else if (type !== "decline") return "move";
    log(
      (type === "accept" ? "Traded " : "Declined ") +
        s.lots[a.i].name +
        " · " +
        a.price +
        (a.swap != null ? " + " + s.lots[a.swap].name : ""),
    );
    if (type === "decline") s.declines[a.from + "-" + a.to] = s.round;
    s.turn = a.from;
    s.phase = "roll";
    delete s.offer;
    return;
  }
  if (s.phase === "auction") {
    const a = s.auction,
      t = s.lots[a.i],
      raise = m.raise ?? 10;
    if (
      type === "bid" &&
      [10, 30, 50].includes(raise) &&
      cash[p] >= a.bid + raise
    ) {
      a.bid += raise;
      a.lead = p;
      log("Bid " + a.bid + " for " + t.name);
    } else if (type === "fold") {
      a.live[p] = false;
      log("Passed on " + t.name);
    } else return "move";
    for (let j = 1; j <= s.n; j++) {
      const q = (p + j) % s.n;
      if (a.live[q] && q !== a.lead) {
        s.turn = q;
        return;
      }
    }
    if (a.lead >= 0) {
      cash[a.lead] -= a.bid;
      t.owner = a.lead;
      log("Won " + t.name + " for " + a.bid, a.lead);
    }
    s.turn = a.from;
    delete s.auction;
    end();
    return;
  }
  if (s.phase === "buy") {
    const t = s.lots[s.position[p]];
    if (type === "buy" && cash[p] >= t.price) {
      cash[p] -= t.price;
      t.owner = p;
      log("Bought " + t.name + " · −" + t.price);
      end();
      return;
    }
    if (type !== "auction") return "move";
    s.phase = "auction";
    s.auction = {
      from: p,
      i: t.i,
      lead: -1,
      bid: 0,
      live: s.out.map((x) => !x),
    };
    s.turn = next(p);
    return;
  }
  const transit = () => {
    s.position[p] = 9;
    s.held[p] = true;
    s.extra = false;
    log("Customs inspection · delayed");
    end();
  };
  function travel(distance) {
    s.position[p] += distance;
    if (s.position[p] >= 32) {
      s.position[p] -= 32;
      cash[p] += 180;
      s.laps[p]++;
      log("Passed Port · +180");
    }
  }
  function settle() {
    if (cash[p] < 0) {
      s.phase = "debt";
      return;
    }
    end();
  }
  function land() {
    const t = s.lots[s.position[p]];
    if (t.price && t.owner === -1) {
      s.phase = "buy";
      log("Landed on " + t.name);
      return;
    }
    if (t.owner >= 0 && t.owner !== p && !t.loan) {
      const r = rent(s, t);
      cash[p] -= r;
      cash[t.owner] += r;
      s.income[t.owner] += r;
      s.paid[p] += r;
      s.creditor = t.owner;
      log(t.name + " · paid P" + (t.owner + 1) + " rent of " + r);
    } else if (t.i === 17) {
      cash[p] -= 90;
      log("City tax · −90");
    } else if (t.i === 9) return transit();
    else if ([3, 24].includes(t.i)) {
      if (!s.deck.length) s.deck = shuffle();
      const card = s.deck.pop();
      s.event = { id: card, title: bulletin[card][0], text: bulletin[card][1] };
      s.phase = "event";
      log(bulletin[card][0]);
      return;
    } else
      log(
        t.name +
          (t.loan ? " · mortgaged" : t.owner === p ? " · your property" : ""),
      );
    settle();
  }
  if (s.phase === "event") {
    if (type !== "resolve") return "move";
    const { id, title } = s.event;
    delete s.event;
    s.phase = "roll";
    const own = s.lots.filter((t) => t.owner === p && !t.loan);
    if (id === 3) return transit();
    if (id === 4 || id === 8) {
      travel(
        (id === 8 ? 32 : families[9].find((i) => i > s.position[p])) -
          s.position[p],
      );
      return land();
    }
    if (id === 2) {
      s.permits[p]++;
      log("Customs permit issued");
      return end();
    }
    const amount = [
      -20 * own.reduce((a, t) => a + t.level, 0),
      35 * new Set(own.filter((t) => complete(s, t)).map((t) => t.group)).size,
      0,
      0,
      0,
      140,
      -85,
      90,
      0,
      -25 * own.filter((t) => t.level).length,
      30 * own.length,
      -110,
    ][id];
    cash[p] += amount;
    log(title + " · " + (amount >= 0 ? "+" : "") + amount);
    settle();
    return;
  }
  if (type === "mortgage" && l?.owner === p && tradable(s, l)) {
    l.loan = true;
    cash[p] += l.price / 2;
    log("Mortgaged " + l.name + " · +" + l.price / 2);
  } else if (
    type === "sell" &&
    l?.owner === p &&
    l.level &&
    balanced(s, l, -1)
  ) {
    l.level--;
    s.stock++;
    cash[p] += l.cost / 2;
    log("Sold floor at " + l.name + " · +" + l.cost / 2);
  } else if (s.phase === "debt") {
    if (type !== "bankrupt") return "move";
    const c = s.creditor;
    if (c != null) {
      cash[c] += cash[p];
      s.paid[p] += cash[p];
      s.income[c] += cash[p];
    }
    cash[p] = 0;
    s.out[p] = true;
    for (const t of s.lots)
      if (t.owner === p) {
        s.stock += t.level;
        t.level = 0;
        t.owner = c ?? -1;
        if (c == null) t.loan = false;
      }
    log("Bankrupt" + (c == null ? "" : " · titles passed to P" + (c + 1)));
    end();
    return;
  } else if (
    type === "redeem" &&
    l?.owner === p &&
    l.loan &&
    cash[p] >= l.price / 2 + 15
  ) {
    l.loan = false;
    cash[p] -= l.price / 2 + 15;
    log("Redeemed " + l.name);
  } else if (
    type === "develop" &&
    l?.owner === p &&
    complete(s, l) &&
    balanced(s, l, 1) &&
    cash[p] >= l.cost &&
    l.level < 4 &&
    s.stock
  ) {
    cash[p] -= l.cost;
    s.stock--;
    l.level++;
    log("Built at " + l.name + " · −" + l.cost);
  } else if (
    type === "offer" &&
    !s.traded &&
    tradable(s, l) &&
    l.owner !== p &&
    Number.isInteger(m.price) &&
    m.price >= 0 &&
    (m.price || m.swap != null) &&
    cash[p] >= m.price
  ) {
    if (
      m.swap != null &&
      (!Number.isInteger(m.swap) ||
        s.lots[m.swap]?.owner !== p ||
        !tradable(s, s.lots[m.swap]))
    )
      return "move";
    s.traded = true;
    s.offer = { from: p, to: l.owner, i, price: m.price, swap: m.swap };
    s.phase = "trade";
    s.turn = l.owner;
    log("Offer on " + l.name);
    return;
  } else if (
    type === "duration" &&
    !s.rolls &&
    p === 0 &&
    [16, 32, 0].includes(m.limit)
  ) {
    s.limit = m.limit;
    return;
  } else if (
    type === "release" &&
    s.held[p] &&
    (s.permits[p] || cash[p] >= 55)
  ) {
    if (s.permits[p]) s.permits[p]--;
    else cash[p] -= 55;
    s.held[p] = false;
    log("Cleared Customs");
    return;
  } else if (type === "roll") {
    const die = () => 1 + Math.floor(Math.random() * 6);
    s.dice = [die(), die()];
    s.rolls++;
    s.last = p;
    s.start = s.position[p];
    const pair = s.dice[0] === s.dice[1];
    if (s.held[p]) {
      s.held[p] = false;
      if (!pair) {
        log("Cleared Customs · missed sailing");
        end();
        return;
      }
    } else if (pair) {
      if (++s.chain === 3) return transit();
      s.extra = true;
    }
    travel(s.dice[0] + s.dice[1]);
    land();
    return;
  } else return "move";
  if (s.phase === "debt" && cash[p] >= 0) end();
}
module.exports = { deal, move, view };
