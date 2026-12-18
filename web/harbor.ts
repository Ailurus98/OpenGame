import { cityscape, miniature, marker } from "./cityscape";
import type { State } from "./main";
import "./harbor.css";
type D = Record<string, any>;
type Button = (
  label: string,
  fn: () => void,
  cls?: string,
  disabled?: boolean,
  desc?: string,
) => string;
const paint = [
  "#f19a78",
  "#80d3ce",
  "#b9a8ff",
  "#ffce66",
  "#ef8ab2",
  "#98bdf9",
  "#b7da8a",
  "#6ad1e6",
  "#ff766c",
  "#ded9cd",
  "#ebdf98",
];
const tokens = [
  "#ff805f",
  "#a895ff",
  "#68d5bb",
  "#ffce55",
  "#f686c3",
  "#87cafa",
];

const repeat = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
function cube(x: number) {
  const side = x === 1 || x === 6 ? 2 : 1;
  const top = [1, 6, 2, 5].includes(x) ? 3 : 2;
  return (
    '<span class="hcCube" role="img" aria-label="Die ' +
    x +
    '">' +
    [x, 7 - x, side, 7 - side, top, 7 - top]
      .map((n) => '<span class="cubed">' + die(n) + "</span>")
      .join("") +
    "</span>"
  );
}
function die(x: number) {
  const points = [
    [1, 1],
    [5, 1],
    [1, 3],
    [3, 3],
    [5, 3],
    [1, 5],
    [5, 5],
  ];
  return `<svg class="hcPips" viewBox="-1 -1 8 8" aria-hidden="true"><rect x="-1" y="-1" width="8" height="8" rx="1.7" fill="#fff9eb"/>${[[3], [0, 6], [0, 3, 6], [0, 1, 5, 6], [0, 1, 3, 5, 6], [0, 1, 2, 4, 5, 6]][x - 1].map((i) => `<circle cx="${points[i][0]}" cy="${points[i][1]}" r=".68" fill="#1e2227"/>`).join("")}</svg>`;
}
const special: Record<number, string> = {
  0: "Earn 180 each time you cross Port.",
  3: "Draw the next city bulletin.",
  9: "Use a permit, pay 55 or try for doubles. A miss costs one turn.",
  17: "Pay 90 into the city treasury.",
  24: "Draw the next city bulletin.",
};
const icons: Record<number, string> = {
  0: "M2 12h19m-7-7 7 7-7 7",
  3: "M3 5h18v14H3zM7 9h10m-10 5h6",
  6: "M3 12l9 8 9-8-9-3zM6 11V6h12v5M12 6V2",
  9: "M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4m-4 4v3",
  10: "M5 4h14v14H5zM7 18l-2 4m12-4 2 4M5 12h14M12 4V1",
  14: "M12 8v13M3 13q0 7 9 8 9-1 9-8M6 11h12M15 5a3 3 0 1 0-6 0 3 3 0 1 0 6 0",
  17: "M5 19 19 5M8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  20: "M14 1 4 14h7l-1 9 10-14h-7z",
};
const coords = (k: number) => [
  k <= 8 ? k : k <= 16 ? 8 : k <= 24 ? 24 - k : 0,
  k <= 8 ? 0 : k <= 16 ? k - 8 : k <= 24 ? 8 : 32 - k,
];
let inspected = -1,
  tab = 0,
  stamp = "",
  lastRoll = -1,
  trade = -1,
  confirmBust = false;
export function harbor(
  s: State,
  who: (i: number) => string,
  button: Button,
  send: (m: D) => void,
  refresh: () => void,
  replay: string,
) {
  const v = s.round.game,
    player = s.you,
    n = v.n,
    turn = v.turn,
    mine = turn === player,
    done = s.round.phase === "finished",
    lots: D[] = v.lots,
    own = lots.filter((t) => t.owner === player),
    cash = v.scores[player],
    a = v.auction,
    o = v.offer;
  const key = [
    s.code,
    v.phase,
    turn,
    v.rolls,
    v.step,
    v.history.length,
    v.note,
  ].join(":");
  if (stamp !== key) {
    inspected = -1;
    trade = -1;
    confirmBust = false;
    stamp = key;
    if (!v.rolls) tab = 0;
  }
  const token = (j: number) =>
    `<i class="pawn" style="--seat:${tokens[j]}">${marker(j)}</i>`;
  const inspect = (i: number) => {
    inspected = inspected === i ? -1 : i;
    trade = -1;
    refresh();
  };
  const action = (
    text: string,
    type: string,
    data: D = {},
    disabled = false,
    cls = "go",
  ) => button(text, () => send({ type, ...data }), cls, !mine || disabled);
  const cashOf = (i: number) =>
    v.out[i] ? "Out" : v.scores[i].toLocaleString("en-US");
  const path = lots
    .map((t, i) => {
      const [x, y] = coords(i),
        tone = paint[t.group] || "#dbded2",
        path = icons[i] || icons[i === 28 ? 6 : 3];
      const info = t.street
        ? `<small>${t.loan ? "Loan" : t.owner < 0 ? t.price : "R " + t.rent}</small>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
      const label = `${t.street ? miniature(t.i, t.level) : ""}<b>${t.name}</b>${info}${t.owner >= 0 ? `<em style="background:${tokens[t.owner]}">${marker(t.owner)}${"▮".repeat(t.level)}</em>` : ""}`;
      return `<div style="grid-area:${y + 1}/${x + 1};--tone:${tone}" class="plot ${t.street ? "" : "civic"} ${v.position[turn] === i ? "current" : ""}">${button(label, () => inspect(i), "district" + (i === inspected ? " here" : ""), false, "Inspect " + t.name)}</div>`;
    })
    .join("");
  const moving = lastRoll !== v.rolls && lastRoll >= 0 && v.rolls > 0;
  lastRoll = v.rolls;
  const pieces = repeat(n, (j) => {
    if (v.out[j]) return "";
    const k = v.position[j],
      [x, y] = coords(k),
      stack = v.position
        .slice(0, j)
        .filter((a: number, i: number) => !v.out[i] && a === k).length;
    if (
      moving &&
      v.last === j &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      requestAnimationFrame(() => {
        const el = document.getElementById("pawn-" + j);
        const d = (k - v.start + 32) % 32;
        if (d && el)
          el.animate(
            Array.from({ length: d + 1 }, (_, z) => {
              const [u, w] = coords((v.start + z) % 32);
              return {
                transform:
                  "translate(" + (u - x) * 100 + "%," + (w - y) * 100 + "%)",
              };
            }),
            { duration: Math.min(590, 95 * d), easing: "ease-in-out" },
          );
      });
    return `<div class="counter" id="pawn-${j}" style="left:${(x * 100) / 9}%;top:${(y * 100) / 9}%;--shift:${(stack % 3) * 27}%;--row:${Math.floor(stack / 3) * 32}%">${token(j)}</div>`;
  });
  const unit = (t: D) =>
    family(t)
      .map(
        (k) =>
          `<span class="lotOwner" style="color:${k.owner < 0 ? "inherit" : tokens[k.owner]}">${k.owner < 0 ? "○" : marker(k.owner)} ${k.name}</span>`,
      )
      .join(" ");
  function family(t: D) {
    return lots.filter((k) => k.group === t.group);
  }
  function manage(t: D) {
    if (
      !mine ||
      done ||
      !["roll", "debt"].includes(v.phase) ||
      t.owner !== player
    )
      return "";
    const i = t.i,
      buttons = [];
    if (t.sell)
      buttons.push(
        action("Sell floor +" + t.cost / 2, "sell", { i }, false, "quiet"),
      );
    if (t.free)
      buttons.push(
        action("Mortgage +" + t.price / 2, "mortgage", { i }, false, "quiet"),
      );
    if (v.phase === "roll") {
      if (t.loan)
        buttons.push(
          action(
            "Redeem " + (t.price / 2 + 15),
            "redeem",
            { i },
            cash < t.price / 2 + 15,
          ),
        );
      if (t.build)
        buttons.push(
          action("Build · " + t.cost, "develop", { i }, cash < t.cost),
        );
    }
    return buttons.join("");
  }
  const t = lots[inspected],
    at = lots[v.position[turn]],
    offerLot = lots[o?.i],
    bidLot = lots[a?.i];
  const field = (val: number, max: number) =>
    `<label>Cash <input id="harborCash" type="number" min="0" max="${max}" value="${Math.min(max, val)}"></label>`;
  const number = (id: string) =>
    Number((document.getElementById(id) as HTMLInputElement).value);
  let title = "",
    info = "",
    buttons = "",
    kicker = mine ? "Your turn" : who(turn) + "’s turn",
    badge = "",
    detail = "",
    large = false;
  const dismiss = button(
    "Back to board",
    () => {
      inspected = -1;
      trade = -1;
      confirmBust = false;
      refresh();
    },
    "quiet",
  );
  if (done) {
    title = v.winner < 0 ? "Shared victory" : who(v.winner) + " wins";
    kicker = "Final standings";
    detail = Array.from({ length: n }, (_, i) => i)
      .sort((a, b) => v.worth[b] - v.worth[a])
      .map(
        (i) =>
          `<div class="hcRow">${token(i)} ${who(i)}<b>${v.out[i] ? "Bankrupt" : v.worth[i]}</b></div>`,
      )
      .join("");
    buttons = replay;
    large = true;
  } else if (trade >= 0 && mine) {
    const deed = lots[trade];
    kicker = "Trade with " + who(deed.owner);
    title = deed.name;
    detail =
      field(deed.price, cash) +
      `<label>Include <select id="swapLot"><option value="-1">Cash only</option>${own
        .filter((l) => l.free)
        .map((l) => `<option value="${l.i}">${l.name} · ${l.price}</option>`)
        .join("")}</select></label>`;
    info = deed.area + " · " + deed.zone + " · Seller can counter.";
    buttons =
      dismiss +
      button(
        "Send offer",
        () => {
          const swap = number("swapLot");
          send({
            type: "offer",
            i: trade,
            price: number("harborCash"),
            swap: swap < 0 ? null : swap,
          });
        },
        "go",
      );
    large = true;
  } else if (t) {
    large = true;
    kicker =
      t.zone +
      (t.price ? " · " + (t.owner < 0 ? "Available" : who(t.owner)) : "");
    title = t.name;
    kicker = t.area + " · " + kicker;
    info =
      special[t.i] ||
      "Price " + t.price + " · Rent " + t.rent + (t.loan ? " · Mortgaged" : "");
    if (t.price) {
      detail = `<div class="hcFamily">${unit(t)}</div>`;
      if (t.street)
        detail += `<div class="rentScale">${t.rents.map((r: number, j: number) => `<span class="${!t.loan && r === t.rent ? "active" : ""}">${["Base", "Set", "I", "II", "III", "IV"][j]}<b>${r}</b></span>`).join("")}</div><small>Build evenly · ${t.cost} per floor · ${v.stock} left</small>`;
      else
        detail +=
          t.group === 9
            ? "Transit fares · 24 / 48 / 96 / 192"
            : "Power earns 7 × the dice total.";
    }
    buttons = dismiss + manage(t);
    if (
      mine &&
      v.phase === "roll" &&
      t.owner >= 0 &&
      t.owner !== player &&
      t.free &&
      !v.traded
    )
      buttons += button(
        "Make offer",
        () => {
          trade = t.i;
          refresh();
        },
        "go",
      );
  } else if (a) {
    title = bidLot.name + " · " + a.bid;
    kicker = "Live auction · " + kicker;
    info =
      (a.lead < 0 ? "Opening bid 10" : who(a.lead) + " leads") +
      " · " +
      a.live.filter(Boolean).length +
      " bidders";
    buttons =
      [10, 30, 50]
        .map((raise) =>
          action("+" + raise, "bid", { raise }, cash < a.bid + raise),
        )
        .join("") + action("Fold", "fold", {}, false, "quiet");
  } else if (o) {
    large = true;
    kicker =
      (o.revised ? "Counteroffer" : "Offer") +
      " · " +
      who(o.from) +
      " → " +
      who(o.to);
    title = offerLot.name;
    info =
      who(o.from) +
      " pays " +
      o.price +
      (o.swap != null ? " + " + lots[o.swap].name : "") +
      " for " +
      offerLot.name;
    detail = unit(offerLot);
    if (mine && !o.revised)
      detail +=
        field(o.price + 30, v.scores[o.from]) +
        button(
          "Counter",
          () => send({ type: "counter", price: number("harborCash") }),
          "quiet",
        );
    buttons =
      action("Accept", "accept") +
      action("Decline", "decline", {}, false, "quiet");
  } else if (v.phase === "event") {
    kicker = "City bulletin · " + kicker;
    title = v.event.title;
    info = v.event.text;
    buttons = action("Continue", "resolve");
  } else if (v.phase === "buy") {
    title = at.name + " · " + at.price;
    kicker = at.area + " · " + at.zone;
    info =
      "Rent " +
      at.rent +
      " · " +
      (at.street ? "Build for " + at.cost + " per floor" : at.zone);
    buttons =
      action("Buy · " + at.price, "buy", {}, cash < at.price) +
      action("Auction", "auction", {}, false, "quiet");
  } else if (v.phase === "debt") {
    title = "Short by " + -v.scores[turn];
    info = confirmBust
      ? "This will eliminate you from the game."
      : "Tap your deeds to sell floors or mortgage property.";
    buttons = confirmBust
      ? dismiss + action("Confirm exit", "bankrupt")
      : button(
          "Declare bankruptcy",
          () => {
            confirmBust = true;
            refresh();
          },
          "quiet",
          !mine,
        );
  } else {
    title = v.held[turn]
      ? "At Customs"
      : v.chain
        ? "Double roll"
        : mine
          ? "Your turn"
          : who(turn) + "’s turn";
    kicker = "World tour · Round " + v.round + (v.limit ? " / " + v.limit : "");
    info = v.held[turn]
      ? "Roll doubles to leave or miss this turn."
      : v.note || "Pass Port to collect 180.";
    if (v.held[turn])
      buttons = action(
        v.permits[player] ? "Use permit" : "Pay 55",
        "release",
        {},
        !v.permits[player] && cash < 55,
        "quiet",
      );
    buttons += action("Roll dice", "roll");
    if (!v.limit && v.round > 32) info += " · Levy " + 15 * (v.round - 32);
    if (!v.rolls && mine)
      badge = `<div class="hcLength">${[16, 32, 0].map((limit, i) => action(["16 rounds", "32 rounds", "Last standing"][i], "duration", { limit }, false, v.limit === limit ? "on" : "")).join("")}</div>`;
  }
  const dice = `<div class="hcDice ${moving ? "rolling" : ""}">${(v.dice || [5, 3]).map(cube).join("")}</div>`;
  const location = t || offerLot || bidLot || lots[v.position[v.last ?? turn]];
  const skyline = cityscape(
    location.i,
    location.name,
    location.zone,
    location.level,
  );
  const center = `<div class="harbor hcCenter ${large ? "expanded" : ""}">${skyline}<div class="hcDecision"><small>${kicker}</small><strong>${title}</strong><span>${info}</span>${detail ? `<div class="hcDetail">${detail}</div>` : ""}<div class="hcActions">${large || a ? "" : dice}${buttons}</div>${badge}</div></div>`;
  const points: number[][] = [...v.timeline, v.worth];
  const peak = Math.max(1, ...points.flat());
  const graph = `<svg class="hcGraph" role="img" aria-label="Net worth by round" viewBox="0 0 300 80"><path d="M2 5H298M2 40H298M2 75H298" stroke="currentColor" opacity=".15" stroke-dasharray="3 3"/>${repeat(
    n,
    (j) => {
      const coords = points.map((x, i) => [
        3 + (i * 294) / (points.length - 1),
        75 - (Math.max(0, x[j]) / peak) * 69,
      ]);
      return `<polyline fill="none" stroke="${tokens[j]}" stroke-linejoin="round" stroke-width="2.8" points="${coords.map((a) => a.join(",")).join(" ")}"/><circle cx="297" cy="${coords.at(-1)![1]}" r="3" fill="${tokens[j]}"/>`;
    },
  )}</svg>`;
  const accounts = repeat(
    n,
    (j) =>
      `<div class="hcSeat ${turn === j && !done ? "hcActive" : ""}">${token(j)}<div><b>${who(j)}${j === player ? " · You" : s.seats[j].bot ? " · Bot" : s.seats[j].online ? "" : " · Away"}</b><small>${lots.filter((t) => t.owner === j).length} deeds · ${v.worth[j]} net${v.held[j] ? " · Customs" : ""}</small></div><strong>${cashOf(j)}</strong></div>`,
  );
  const tabs = ["Portfolio", "Trade", "Activity"]
    .map((x, j) =>
      button(
        x,
        () => {
          tab = j;
          refresh();
        },
        j === tab ? "on" : "",
      ),
    )
    .join("");
  const filtered =
    tab === 0
      ? own
      : lots.filter((t) => t.owner >= 0 && t.owner !== player && t.free);
  const portfolio = filtered
    .map((l) =>
      button(
        `<i style="background:${paint[l.group]}"></i><b>${l.name}</b><span>${tab ? who(l.owner) : l.loan ? "Mortgaged" : l.level ? l.level + " floors" : l.set ? "Full set" : l.zone}</span><b>${tab ? l.price : "+" + l.rent}</b>`,
        () => {
          inspected = l.i;
          trade = -1;
          refresh();
          document
            .querySelector(".hcCenter")
            ?.scrollIntoView({ block: "nearest" });
        },
        "hcDeed",
      ),
    )
    .join("");
  const feed = v.history
    .map((x: string) => `<div class="hcLog">${x}</div>`)
    .join("");
  const summary = `<div class="hcTotals"><span>Rent in<b>+${v.income[player]}</b></span><span>Rent out<b>−${v.paid[player]}</b></span><span>Permits<b>${v.permits[player]}</b></span></div>`;
  return `<div class="hc"><div class="hcBoard table">${path}${pieces}${center}</div><div class="hcSide"><div class="glass hcBank"><div class="hcRow">Players <small>Cash</small></div>${accounts}</div><div class="glass hcMarket"><div class="hcTabs">${tabs}</div>${tab === 0 ? summary : tab === 2 ? "<strong>Net worth by round</strong>" + graph : ""}<div class="hcList">${tab === 2 ? feed || "No moves yet." : portfolio || (tab ? "No opposing deeds available yet." : "Buy at the listed price or bid at auction. Own every city in a country to build.")}</div></div><div class="hcNews">${v.note || "Tap a city to explore its neighborhood and rent."}</div></div></div>`;
}
