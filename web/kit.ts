const many = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join("");
const svg = (size: string, body: string, cls = "tokenArt") =>
  `<svg class="${cls}" aria-hidden="true" viewBox="0 0 ${size}">${body}</svg>`;
export const flightColors = ["#ff895c", "#8dd9ca", "#baa6ff", "#ffd775"];
export function chipStack(pot: number) {
  return svg(
    "154 57",
    many(3, (i) =>
      many(
        Math.min(7, 1 + Math.floor(pot / [30, 15, 60][i])),
        (j) =>
          `<g transform="translate(${31 + i * 46} ${45 - j * 5})"><ellipse cy="4" rx="22" ry="8" fill="#17212c"/><ellipse rx="22" ry="8" fill="${flightColors[i]}" stroke="#1c282c"/><ellipse rx="18" ry="6" fill="none" stroke="white" stroke-width="3" stroke-dasharray="6 5"/></g>`,
      ),
    ),
    "chips",
  );
}
export function roundel(side: number) {
  return svg(
    "64 64",
    side
      ? '<circle cx="32" cy="32" r="22" fill="none" stroke="#ff714a" stroke-width="10"/>'
      : '<path d="M13 13l38 38m0-38L13 51" stroke="#26353d" stroke-width="11" stroke-linecap="round"/>',
  );
}
export function stone(id: string, side: number, crown = false) {
  const lit = side === 1;
  const fill =
    id === "connect4"
      ? lit
        ? "#ffcf59"
        : "#ff7551"
      : lit
        ? "#fff8e3"
        : "#233139";
  return svg(
    "60 60",
    `<circle cx="30" cy="32" r="26" fill="#162125aa"/><circle cx="30" cy="28" r="25" fill="${fill}" stroke="#202728" stroke-width="1.5"/><path d="M12 22Q17 9 34 10" fill="none" stroke="#ffffff80" stroke-width="4" stroke-linecap="round"/>${id === "checkers" || id === "connect4" ? '<circle cx="30" cy="28" r="17" fill="none" stroke="#8888" stroke-width="2"/>' : ""}${crown ? '<path d="M16 21l7 6 7-11 7 11 7-6-4 17H20z" fill="#e5a639"/>' : ""}`,
  );
}
const dots = (n: number) =>
  [
    [0],
    [4],
    [0, 8],
    [0, 4, 8],
    [0, 2, 6, 8],
    [0, 2, 4, 6, 8],
    [0, 2, 3, 5, 6, 8],
    [0, 2, 3, 4, 5, 6, 8],
    [0, 1, 2, 3, 5, 6, 7, 8],
    [0, 1, 2, 3, 4, 5, 6, 7, 8],
  ][n] || [];
export function pipDie(n: number) {
  return `<span class="die" aria-label="Die ${n}">${svg(
    "36 36",
    dots(n)
      .map(
        (i) =>
          `<circle cx="${7 + (i % 3) * 11}" cy="${7 + Math.floor(i / 3) * 11}" r="3.7" fill="${n === 1 ? "#ed593d" : "#182222"}"/>`,
      )
      .join(""),
  )}</span>`;
}
export function mahjong(k: string, n: number, label: string) {
  const icons = dots(n)
    .map(
      (i) =>
        `<g transform="translate(${6 + (i % 3) * 11} ${7 + Math.floor(i / 3) * 12})">${k === "tong" ? '<circle r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle r="1.3" fill="#bc352b"/>' : '<path d="M-1-5h3v10h-3zM-3-1h7v2h-7z" fill="#24725a"/>'}</g>`,
    )
    .join("");
  const glyph =
    k === "wan"
      ? "一二三四五六七八九"[n - 1]
      : k === "feng"
        ? "東南西北"[n - 1]
        : k === "jian"
          ? "中發白"[n - 1]
          : "✿";
  return `<span class="mini ivory ${k === "wan" ? "red" : ""}">${["tong", "tiao"].includes(k) ? svg("34 38", icons) : glyph}<small>${n} ${label}</small></span>`;
}
export function playingCard(rank: string, suit: string, red: boolean) {
  return `<span class="mini standard ${red ? "red" : ""}"><strong>${rank}</strong><b>${suit}</b><small>${rank}</small></span>`;
}
