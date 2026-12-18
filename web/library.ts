import catalog from "../catalog.json";
import { icon } from "./art";
import { cover } from "./covers";
type Entry = (typeof catalog)[number];
export function entry(id: string) {
  return catalog.find((g) => g.id === id)!;
}
let filter = "All",
  search = "";
const colors = [
  "#ffb89d",
  "#cdc7fc",
  "#acddc7",
  "#f9d783",
  "#adcff7",
  "#f2bacc",
  "#b8e1db",
  "#fdd1a4",
  "#c5d3fc",
  "#d6e6a2",
];
export function accent(id: string) {
  return colors[catalog.findIndex((g) => g.id === id) % colors.length];
}
export function seats(g: Entry) {
  return (g.min === g.max ? g.min : g.min + "–" + g.max) + " players";
}
function card(g: Entry, selected: boolean, host: boolean) {
  const key = ["word", "flip"].includes(g.id) ? g.id : "game-" + g.id;
  return `<button type="button" data-do="${key}" aria-pressed="${selected}" style="--accent:${accent(g.id)}" class="pick ${g.id === "word" ? "peach" : g.id === "flip" ? "purple" : ""}" ${!host ? "disabled" : ""}>
 <span class="cardTop"><span class="tag">${g.category}</span><span class="radio">${selected ? icon("check", 18) : ""}</span></span>
 ${cover(g.id, g.art)}
 <span class="gameTitle ${g.title.length > 13 ? "long" : ""}">${g.title}</span><span class="meta">${icon("users", 16)}${seats(g)}<b></b>${icon("clock", 15)}${g.time} min</span></button>`;
}
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")
export function library(id: string, host: boolean, n: number) {
  const filters = [
    "All",
    "Fits room",
    ...new Set(catalog.map((g) => g.category)),
  ];
  const matches = catalog.filter(
    (g) =>
      (filter === "All" ||
        filter === g.category ||
        (filter === "Fits room" && n >= g.min && n <= g.max)) &&
      normalize(g.title + " " + g.aliases).includes(normalize(search)),
  );
  return `<div class="browse"><div class="filters">${filters.map((f) => `<button data-category="${f}" aria-pressed="${filter === f}">${f === "All" ? "All " + catalog.length : f}</button>`).join("")}</div>
 <label class="find"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input id="search" type="search" placeholder="Search" aria-label="Find a game" value="${search.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"></label></div>
 <div class="picks">${matches.map((g) => card(g, id === g.id, host)).join("") || '<div class="empty">No games match. <button data-category="All">Clear filters</button></div>'}</div>`;
}
export function bindLibrary(update: () => void) {
  document.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id !== "search") return;
    search = el.value;
    const pos = el.selectionStart;
    update();
    const field = document.getElementById("search") as HTMLInputElement;
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(pos, pos);
  });
  document.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>(
      "[data-category]",
    );
    if (btn) {
      filter = btn.dataset.category!;
      if (filter === "All") search = "";
      update();
    }
  });
}
