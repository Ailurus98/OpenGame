import type { State } from "./main";
import { cover } from "./covers";
import "./roomplay.css";
type Data = Record<string, any>;
type Pick = (
  label: string,
  fn: () => void,
  cls?: string,
  disabled?: boolean,
  desc?: string,
) => string;
const each = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const row = (body: string) => '<div class="rpRow">' + body + "</div>";
const value = (id: string) =>
  (document.getElementById(id) as HTMLInputElement).value;
const checked = (id: string) =>
  (document.getElementById(id) as HTMLInputElement).checked;
const format = (ms: number) => {
  const t = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(t / 60), t % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
};
let received: State | undefined,
  reference = 0;
setInterval(() => {
  const clock = document.querySelector<HTMLElement>("[data-countdown]");
  if (clock)
    clock.textContent = format(
      Number(clock.dataset.countdown) - performance.now(),
    );
}, 200);
function hideRole() {
  document
    .querySelector<HTMLDetailsElement>(".privateRole")
    ?.removeAttribute("open");
}
document.addEventListener("visibilitychange", hideRole);
window.addEventListener("blur", hideRole);
document.addEventListener(
  "toggle",
  (e) => {
    if ((e.target as Element)?.matches?.(".privateRole[open]")) {
      const node = e.target as HTMLDetailsElement;
      setTimeout(() => node.removeAttribute("open"), 12000);
    }
  },
  true,
);
document.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "moderate") {
    const option = document.querySelector<HTMLOptionElement>(
      "#mobCount option:last-child",
    )!;
    option.disabled =
      el.checked && +option.value * 2 >= +el.dataset.players! - 1;
    if (option.disabled && option.selected)
      (document.querySelector("#mobCount") as HTMLSelectElement).selectedIndex =
        0;
  }
});
const descriptions: Record<string, string> = {
  Mafia: "Coordinate with the other Mafia during the night.",
  Doctor: "Choose a person to protect each night.",
  Detective: "Ask about one person’s allegiance each night.",
  Citizen: "Listen for inconsistencies and vote with the town.",
  Moderator: "Guide night actions and resolve them aloud. You do not vote.",
};
function mafia(
  s: State,
  who: (i: number) => string,
  pick: Pick,
  send: (m: Data) => void,
  replay: string,
) {
  const v = s.round.game,
    p = s.you,
    host = p === 0,
    n = v.n;
  const action = (
    title: string,
    type: string,
    options: Data = {},
    cls = "soft",
  ) => pick(title, () => send({ type, ...options }), cls);
  const roster = () =>
    each(
      n,
      (j) =>
        `<div class="rpStat"><b>${who(j)}</b><span>${v.roster[j]}</span></div>`,
    );
  if (v.phase === "setup")
    return `<div class="rpArt">${cover("mafia", "mask")}</div><h3>${n} people · In person</h3><p>Keep your phone private. Play out the night and discuss face to face.</p>${
      host
        ? `<div class="roleSetup"><label>Mafia <select id="mobCount">${each(Math.floor((n - 1) / 2), (j) => "<option " + (j + 1 === Math.floor(n / 4) ? "selected" : "") + ">" + (j + 1) + "</option>")}</select></label>
 <label>Doctor <input type="checkbox" id="medic" checked></label><label>Detective <input type="checkbox" id="sleuth" checked></label>
 ${n > 4 ? '<label>Host moderates instead of playing <input type="checkbox" id="moderate" data-players="' + n + '"></label>' : ""}</div><p>Remaining players are citizens.</p>
 ${pick("Deal private roles", () => send({ type: "deal", mafia: +value("mobCount"), doctor: checked("medic"), detective: checked("sleuth"), moderator: n > 4 && checked("moderate") }), "primary")}`
        : "<b>Waiting for the host to deal roles…</b>"
    }`;
  if (v.phase === "finished")
    return "<h3>Roles revealed</h3>" + roster() + replay;
  let body = `<details class="privateRole"><summary>Private role</summary><h3>${v.role}</h3><p>${descriptions[v.role]}</p>${v.roster ? roster() : ""}<small>Tap again to hide · Closes in 12s</small></details>`;
  const oldVote = document.querySelector<HTMLSelectElement>("#nominee");
  const selected =
    oldVote?.dataset.ballot === String(v.ballot) ? Number(oldVote.value) : -1;
  const live = v.alive.filter(Boolean).length;
  if (v.phase === "vote") {
    body += `<h3>Anonymous vote</h3><p>${v.cast} / ${live} ballots received</p><progress max="${live}" value="${v.cast}"></progress>`;
    if (!v.alive[p]) body += "<p>You’re observing this vote.</p>";
    else if (v.voted) body += "<b>Vote locked</b>";
    else
      body += `<label>Choose one <select id="nominee" data-ballot="${v.ballot}"><option value="-1">Skip</option>${each(n, (i) => (i !== p && v.alive[i] ? '<option value="' + i + '" ' + (i === selected ? "selected" : "") + ">" + who(i) + "</option>" : ""))}</select></label>${pick("Lock vote", () => send({ type: "vote", ballot: v.ballot, target: +value("nominee") }), "primary")}`;
    if (host)
      body +=
        '<details class="rpMore"><summary>Manage ballot</summary>' +
        row(
          action("Close and count", "close") + action("Cancel vote", "cancel"),
        ) +
        "</details>";
    return body;
  }
  if (received !== s) {
    received = s;
    reference = performance.now();
  }
  const until = reference + v.deadline - s.now;
  body += `<div class="rpClock ${v.period === "Night" ? "rpNight" : ""}"><small>${v.period} · ${v.deadline ? "Running" : v.left ? "Paused" : "Time’s up"}</small><time ${v.deadline ? 'data-countdown="' + until + '"' : ""}>${format(v.deadline ? until - performance.now() : v.left)}</time></div>`;
  if (v.tally) {
    const max = Math.max(...v.tally),
      top = v.tally.indexOf(max);
    body +=
      "<h3>" +
      (!max
        ? "No votes"
        : v.tally.filter((x: number) => x === max).length > 1
          ? "Tie · Vote again?"
          : top === n
            ? "Skip wins"
            : who(top) + " leads") +
      "</h3>" +
      each(n + 1, (i) =>
        v.tally[i]
          ? `<div class="rpStat">${i === n ? "Skip" : who(i)}<b>${v.tally[i]} ${v.tally[i] === 1 ? "vote" : "votes"}</b></div>`
          : "",
      );
  }
  if (!host)
    return (
      body +
      "<p>" +
      (v.alive[p]
        ? "Waiting for the host to open a vote."
        : "You’re sitting out.") +
      "</p>"
    );
  return (
    body +
    row(
      (v.deadline
        ? action("Pause", "pause")
        : v.left
          ? action("Resume", "resume")
          : "") + action("+30 sec", "extend"),
    ) +
    `<div class="rpRow"><select aria-label="Timer duration" id="duration">${[10, 30, 60, 90, 120, 180, 300, 600].map((x) => '<option value="' + x + '" ' + (x === 120 ? "selected" : "") + ">" + format(x * 1000) + "</option>").join("")}</select>${["Night", "Discussion"].map((period) => pick("Start " + period.toLowerCase(), () => send({ type: "clock", period, seconds: +value("duration") }))).join("")}</div>` +
    action(v.tally ? "Vote again" : "Open voting", "open", {}, "primary") +
    '<details class="rpMore"><summary>Players · ' +
    live +
    " active</summary>" +
    each(n, (i) =>
      i === 0 && v.role === "Moderator"
        ? ""
        : '<div class="rpStat">' +
          who(i) +
          action(v.alive[i] ? "Mark out" : "Bring back", "toggle", {
            seat: i,
          }) +
          "</div>",
    ) +
    '</details><details class="rpMore"><summary>End game</summary>' +
    action("End and reveal roles", "finish") +
    "</details>"
  );
}
const trainNames = ["A", "B", "C"];
export function roomPlay(
  s: State,
  who: (i: number) => string,
  pick: Pick,
  send: (m: Data) => void,
  replay: string,
) {
  const v = s.round.game,
    id = s.game,
    p = s.you;
  const wrap = (t: string) => '<div class="roomPlay">' + t + "</div>";
  if (id === "mafia") return wrap(mafia(s, who, pick, send, replay));
  const signal = id === "signal100",
    team = id === "pulsegrid",
    done = v.phase === "finished",
    last = v.last;
  const lock = (value: number) => send({ type: "lock", value, round: v.round });
  const title = done
    ? team
      ? v.cleared >= 4
        ? "Grid restored"
        : "Grid offline"
      : v.winners.map(who).join(" & ") + " · Top score"
    : "Round " + v.round + " / 6";
  let body = `<div class="rpArt">${cover(id, signal ? "signal" : team ? "battery" : "train")}</div><h3>${title}</h3>`;
  if (team) body += "<b>" + v.cleared + " / 4 circuits restored</b>";
  if (!done) {
    body += signal
      ? `<div class="rpGoal">Beacon <strong>${v.beacon}</strong></div><p>Aim halfway between the beacon and the group average. Closest earns 3. Within 5 earns 1.</p>`
      : team
        ? `<div class="rpGoal">Demand <strong>${v.demand}</strong></div><p>Agree on an exact total. You have ${v.charge[p]} charge. Recover 2 after each round.</p>`
        : "<p>Pick a carriage. If it goes over capacity, everyone inside scores zero.</p>";
    if (v.mine == null) {
      if (signal)
        body += row(
          '<input aria-label="Prediction" type="number" min="0" max="100" id="prediction" value="' +
            v.beacon +
            '">' +
            pick(
              "Lock number",
              () => {
                const field = document.getElementById(
                  "prediction",
                ) as HTMLInputElement;
                field.required = true;
                if (field.reportValidity()) lock(+field.value);
              },
              "primary",
            ),
        );
      else if (team)
        body += row(
          each(Math.min(v.charge[p], 3) + 1, (i) =>
            pick("Send " + i, () => lock(i), "primary"),
          ),
        );
      else
        body += row(
          each(3, (i) =>
            pick(
              `<b>${trainNames[i]}</b><span>${v.cars[i].cap} ${v.cars[i].cap === 1 ? "seat" : "seats"}</span><strong>+${v.cars[i].points}</strong>`,
              () => lock(i),
              "rpCar",
            ),
          ),
        );
    } else
      body +=
        "<b>Locked · " +
        (signal || team ? v.mine : trainNames[v.mine]) +
        "</b>";
    body += `<progress max="${v.n}" value="${v.locked}"></progress><small>${v.locked} / ${v.n} locked</small>`;
  }
  if (last) {
    const summary = team
      ? last.sum +
        " / " +
        last.demand +
        (last.clear ? " · Restored" : " · Missed")
      : signal
        ? "Target " + last.target.toFixed(1) + " · Beacon " + last.beacon
        : "Boarding results";
    body += `<div class="rpRecap"><b>Round ${last.round} · ${summary}</b>${each(v.n, (i) => '<div class="rpStat">' + who(i) + "<b>" + (signal || team ? last.picks[i] : trainNames[last.picks[i]]) + (team ? " sent" : " · +" + last.gain[i] + " pts") + "</b></div>")}</div>`;
  }
  return wrap(body + (done ? replay : ""));
}
