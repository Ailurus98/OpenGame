import type { State } from "./main";
import "./fleet.css";
type Pick = (
  label: string,
  fn: () => void,
  cls?: string,
  disabled?: boolean,
  desc?: string,
) => string;
type Report = { area: number[]; count: number; cell: number };
const many = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const letters = "ABCDEFGHIJKL";
const tag = (i: number) => letters[Math.floor(i / 12)] + ((i % 12) + 1);
const paints = [
  "#faaf65",
  "#a2b8ff",
  "#83e4c1",
  "#ff96a4",
  "#f3dc72",
  "#8fdef7",
  "#dda9ff",
];
// Each ship uses its actual length to keep details at a constant scale on the chart.
function hull(j: number, length: number) {
  const w = length * 36,
    mid = w / 2,
    ink = "#192f43";
  const turret = (x: number) =>
    `<circle cx="${x}" cy="18" r="7" fill="${ink}"/><path stroke="#f9f2dc" stroke-width="2" d="M${x} 16h10m-10 4h10"/>`;
  const deck =
    j === 0
      ? `<path d="M14 11H195M14 24H195" stroke="${ink}" stroke-width="2"/><path stroke="white" stroke-width="2" stroke-dasharray="8 5" d="M10 18H200"/><rect x="83" y="3" width="32" height="8" rx="2" fill="${ink}"/>${many(3, (i) => `<path d="M${26 + i * 52} 14l6 3 9-6 2 2-4 6 6 3-2 2-12-3-6 2 2-4Z" fill="${ink}"/>`)}`
      : j === 3
        ? `<rect x="42" y="12" width="47" height="12" rx="6" fill="${ink}"/><path d="M60 3H70V33H60Z" fill="${ink}"/><circle cx="65" cy="18" r="4" fill="white"/>`
        : `<rect x="${mid - 15}" y="10" width="26" height="16" rx="4" fill="${ink}"/><rect x="${mid - 9}" y="13" width="12" height="10" rx="2" fill="#fff8df"/>${turret(w - 26)}${length >= 3 ? turret(20) : ""}${j === 1 ? turret(47) + turret(w - 48) : ""}`;
  return `<svg aria-hidden="true" viewBox="0 0 ${w} 36"><path d="${j === 3 ? "M4 18Q22 -5 119 9Q136 12 141 18Q136 25 119 27Q22 41 4 18Z" : `M4 6H${w - 28}Q${w - 12} 6 ${w - 3} 18Q${w - 12} 30 ${w - 28} 30H4L8 18Z`}" stroke="${ink}" stroke-width="2" fill="${paints[j]}"/>${deck}</svg>`;
}
let key = "",
  ship = 0,
  vertical = false,
  target = -1,
  home = false,
  scan = false,
  zoom = false,
  stamp = "";
export function fleet(
  s: State,
  who: (i: number) => string,
  pick: Pick,
  send: (m: Record<string, unknown>) => void,
  refresh: () => void,
  replay: string,
) {
  const v = s.round.game,
    p = s.you,
    q = 1 - p,
    mine = s.round.turn === p,
    setup = v.phase === "deploy",
    done = v.phase === "over",
    edit = setup && !v.ready[p];
  const own: number[][] = v.home,
    enemy: (number[] | null)[] = v.contacts,
    sizes: number[] = v.sizes,
    names: string[] = v.types;
  if (key !== s.code + "-" + s.match) {
    key = s.code + "-" + s.match;
    ship = 0;
    vertical = own[0][1] - own[0][0] === 12;
    target = -1;
    scan = home = zoom = false;
    stamp = "";
  }
  if (stamp !== v.phase + ":" + (setup ? JSON.stringify(own) : v.step)) {
    target = -1;
    scan = false;
    stamp = v.phase + ":" + (setup ? JSON.stringify(own) : v.step);
  }
  const local = (fn: () => void) => {
    const box = document.querySelector(".navScroll"),
      left = box?.scrollLeft || 0,
      top = box?.scrollTop || 0;
    fn();
    refresh();
    document.querySelector(".navScroll")?.scrollTo(left, top);
  };
  const action = (
    label: string,
    fn: () => void,
    cls = "navTool",
    off = false,
  ) => pick(label, () => local(fn), cls, off);
  const atBase = setup || home,
    ships = atBase ? own : enemy,
    shots: number[] = atBase ? v.incoming : v.shots;
  const hits: number[] = atBase
    ? shots.filter((x) => own.some((a) => a.includes(x)))
    : v.hits;
  const destroyed = (a: number[] | null) =>
    !!a && a.every((i) => shots.includes(i));
  const sunk = ships.filter(destroyed).length;
  const preview = (i: number) =>
    Array.from({ length: sizes[ship] }, (_, k) => i + k * (vertical ? 12 : 1));
  const fits = (i: number) =>
    i >= 0 &&
    (vertical ? Math.floor(i / 12) : i % 12) + sizes[ship] <= 12 &&
    !preview(i).some((x) => own.some((a, j) => j !== ship && a.includes(x)));
  const placed = target >= 0 && edit && fits(target),
    scans: Report[] = v.scans;
  const near = (i: number, c: number) =>
    c >= 0 &&
    Math.abs((i % 12) - (c % 12)) < 2 &&
    Math.abs(Math.floor(i / 12) - Math.floor(c / 12)) < 2;
  const diagram = (a: number[], j: number, ghost = false) => {
    const tall = a[1] - a[0] === 12;
    return `<div class="vessel ${tall ? "tall" : ""} ${ghost ? "planned" : destroyed(a) ? "wreck" : edit && j === ship ? "marked" : ""}" style="grid-area:${2 + Math.floor(a[0] / 12)}/${2 + (a[0] % 12)}/span ${tall ? a.length : 1}/span ${tall ? 1 : a.length};--length:${a.length}">${hull(j, a.length)}</div>`;
  };
  const tiles = many(144, (i) => {
    const fired = shots.includes(i),
      hit = hits.includes(i),
      report = !atBase && scans.find((r) => r.cell === i);
    const invalid =
      scan && (i % 12 === 0 || i % 12 === 11 || i < 12 || i >= 132 || !!report);
    const disabled = edit
      ? false
      : atBase || !mine || done || (scan ? invalid : fired);
    const cls = [
      "navTile",
      !atBase &&
      target >= 0 &&
      (target % 12 === i % 12 || Math.floor(target / 12) === Math.floor(i / 12))
        ? "guideLine"
        : "",
      hit ? "strike" : fired ? "splash" : "",
      !atBase && scans.some((r) => r.area.includes(i)) ? "swept" : "",
      scan && near(i, target) ? "ping" : "",
      target === i ? "aim" : "",
      placed && preview(target).includes(i) ? "placeOK" : "",
      shots.at(-1) === i ? "recent" : "",
    ].join(" ");
    const label = hit
      ? "Hit"
      : fired
        ? "Miss"
        : edit
          ? "Place"
          : scan
            ? "Sonar center"
            : "Target";
    return pick(
      `<span>${hit ? "✹" : fired ? "•" : ""}</span>${report ? `<small>${report.count}</small>` : ""}`,
      () =>
        local(() => {
          target = i;
        }),
      cls,
      disabled,
      label + " " + tag(i),
    ).replace(
      "data-choice=",
      `style="grid-area:${2 + Math.floor(i / 12)}/${2 + (i % 12)}" data-choice=`,
    );
  });
  const axes = many(
    12,
    (i) =>
      `<i style="grid-area:1/${i + 2}">${i + 1}</i><i style="grid-area:${i + 2}/1">${letters[i]}</i>`,
  );
  const grid = `<div class="navScroll ${zoom ? "enlarged" : ""}"><div class="navChart">${axes}${tiles}${ships.map((a, j) => (a ? diagram(a, j) : "")).join("")}${placed ? diagram(preview(target), ship, true) : ""}</div></div>`;
  const docks = many(7, (j) => {
    const a = ships[j],
      lost = destroyed(a);
    const label = `<strong>${names[j]}</strong><div class="navIcon">${hull(j, sizes[j])}</div><div class="integrity">${many(sizes[j], (k) => '<i class="' + (a && shots.includes(a[k]) ? "breach" : "") + '"></i>')}</div>`;
    return pick(
      label,
      () =>
        local(() => {
          ship = j;
          vertical = own[j][1] - own[j][0] === 12;
          target = -1;
        }),
      "navShip " +
        (edit && j === ship ? "marked" : "") +
        (lost ? " wreck" : ""),
      !edit,
      names[j] + " · " + sizes[j] + " sections" + (lost ? " · sunk" : ""),
    );
  });
  const title = setup
    ? edit
      ? "Deploy your fleet"
      : "Fleet locked"
    : done
      ? who(v.winner) + " wins!"
      : mine
        ? "Your turn"
        : who(q) + "’s turn";
  const tabs = setup
    ? ""
    : action(
        "Radar",
        () => {
          home = false;
          target = -1;
          scan = false;
        },
        home ? "navTool" : "navTool active",
      ) +
      action(
        "My fleet",
        () => {
          home = true;
          target = -1;
          scan = false;
        },
        home ? "navTool active" : "navTool",
      );
  const controls = edit
    ? action(vertical ? "↕ Vertical" : "↔ Horizontal", () => {
        vertical = !vertical;
      }) +
      pick(
        "Shuffle",
        () => {
          send({ type: "shuffle" });
          ship = 0;
        },
        "navTool",
      ) +
      (target >= 0
        ? pick(
            "Place " + tag(target),
            () => {
              send({ type: "place", cell: target, ship, vertical });
              target = -1;
            },
            "navConfirm",
            !placed,
          )
        : pick("Lock fleet", () => send({ type: "ready" }), "navConfirm")) +
      (target >= 0
        ? action("Cancel", () => {
            target = -1;
          })
        : "")
    : setup || done
      ? ""
      : home
        ? action(
            "Return to radar",
            () => {
              home = false;
            },
            "navTool active",
          )
        : action(
            "Sonar · " + (2 - scans.length),
            () => {
              scan = !scan;
              target = -1;
            },
            scan ? "navTool active" : "navTool",
            !mine || scans.length >= 2,
          ) +
          pick(
            (scan ? "Scan" : "Fire") + (target < 0 ? "" : " " + tag(target)),
            () => send({ type: scan ? "scan" : "fire", cell: target }),
            "navConfirm",
            !mine || target < 0,
          );
  const note = setup
    ? edit
      ? target >= 0
        ? !placed
          ? "Overlaps a ship or runs off the chart."
          : "Confirm placement or tap another square."
        : "Choose a ship below, then tap its starting square."
      : "Waiting for " + who(q) + " to lock their fleet."
    : scan
      ? "Select a 3 × 3 area. A scan costs one turn."
      : home
        ? "Incoming fire · " +
          hits.length +
          (hits.length === 1 ? " section hit" : " sections hit")
        : done
          ? "Enemy positions revealed"
          : mine
            ? "Choose a square, then confirm fire."
            : "Track incoming shots under My fleet.";
  return `<section class="naval"><div class="navHeader"><strong>${title}</strong><small>${setup ? "7 ships · 27 sections" : sunk + " / 7 sunk"}</small></div>
 <div class="navTools navTop">${tabs}${action(
   zoom ? "Fit chart" : "Zoom +",
   () => {
     zoom = !zoom;
   },
 )}</div>
 ${
   !setup && v.log.length
     ? `<div class="navLog">${v.log
         .slice(0, 2)
         .map(
           (e: { p: number; result: string }) =>
             (e.p === p ? "You" : who(q)) + " · " + e.result,
         )
         .join("　/　")}</div>`
     : ""
 }
 ${grid}<div class="navTools navActions">${controls}</div><p class="navNote">${note}</p>
 ${!atBase && scans.length ? '<div class="navLog">' + scans.map((r) => "Sonar " + tag(r.cell) + " · " + r.count + " / 9").join("　/　") + "</div>" : ""}
 <div class="navDocks">${docks}</div>
 ${!setup ? '<div class="navKey"><b>✹ Hit</b><span>● Miss</span><span>▧ Sunk</span><span>▣ Sonar</span></div>' : ""}</section>${done ? replay : ""}`;
}
