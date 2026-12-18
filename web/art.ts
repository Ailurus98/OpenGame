const ink = "#191918",
  paper = "#fffaf0";
const paths: Record<string, string> = {
  sun: "M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  moon: "M21 14A9.3 9.3 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z",
  users:
    "M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 3a4 4 0 0 1 0 7.5M22 21v-2a5 5 0 0 0-4-4.8",
  clock: "M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 6v6l4 2",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zM17 10l5 5m0-5-5 5",
  settings:
    "M10 2h4l.8 2.7 2 .9 2.7-1.1 2 3.5-1.9 2.2v3.6l1.9 2.2-2 3.5-2.7-1.1-2 .9L14 22h-4l-.8-2.7-2-.9-2.7 1.1-2-3.5 1.9-2.2v-3.6L2.5 8l2-3.5 2.7 1.1 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0",
  copy: "M10 8h10q2 0 2 2v10q0 2-2 2H10q-2 0-2-2V10q0-2 2-2M4 16q-2 0-2-2V4q0-2 2-2h10q2 0 2 2",
  invite:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8M19 8v6m-3-3h6",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  check: "M5 12l5 5L20 7",
  close: "M6 6l12 12M6 18 18 6",
  plus: "M4 12h16M12 4v16",
  edit: "M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  expand: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  crown: "M2 6l5.5 4L12 3l4.5 7L22 6l-3 11H5zM6 21h12",
  wifi: "M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3.5 8 0M12 20v-.1",
  person: "M19 20a7 6 0 0 0-14 0M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
  back: "M20 12H4m7-7-7 7 7 7",
  link: "M10 14q-4-4 2-9l1-1a5 5 0 0 1 7 7l-2 2M14 10q4 4-2 9l-1 1a5 5 0 0 1-7-7l2-2",
};
export function icon(key: string, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
export const logo = `<svg aria-hidden="true" width="45" height="40" viewBox="0 0 114 100"><path d="M3 74Q9 12 33 15H81Q105 12 111 74Q110 98 89 87L73 71H41L25 87Q4 98 3 74" fill="currentColor"/><path d="M22 44h24M34 32v24" stroke="var(--paper)" stroke-width="8" stroke-linecap="round"/><circle cx="72" cy="50" r="6.5" fill="var(--paper)"/><circle cx="86" cy="36" r="6.5" fill="#ff6745"/></svg>`;

function star(x: number, y: number, r: number, color = ink) {
  return `<path transform="translate(${x} ${y}) scale(${r / 20})" d="M0-23Q2-2 19 0Q2 2 0 23Q-2 2-19 0Q-2-2 0-23" fill="${color}"/>`;
}
function dots(x: number, y: number, cols: number, rows: number) {
  return Array.from(
    { length: cols * rows },
    (_, i) =>
      `<circle cx="${x + (i % cols) * 7}" cy="${y + Math.floor(i / cols) * 7}" r="1.4" opacity=".5"/>`,
  ).join("");
}
const spy = `
${dots(66, 78, 10, 6)}${dots(285, 186, 7, 5)}
${star(48, 141, 15)}${star(327, 137, 11)}${star(118, 44, 10, paper)}${star(288, 236, 16)}
<g transform="rotate(10 268 74)">
<path fill="${paper}" d="M216 68a54 44 0 1 1 34 41l-28 12 9-23q-15-14-15-30"/>
<path fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round" d="M254 58c0-21 34-20 34-2 0 14-17 12-17 21"/>
<circle cx="271" cy="91" r="5.7"/>
</g>
<g transform="translate(-3 2) rotate(-8 175 167)">
<path d="M77 241l8-56 43-29h96l42 28 4 60z" fill="${ink}"/>
<path fill="${ink}" d="M115 117h129l-11 68-50 40-59-33z"/>
<path fill="${paper}" d="M135 143q16 5 39 16-33 15-39-16M220 143q-19 6-38 16 34 14 38-16"/>
<circle cx="159" cy="154" r="6.3"/><circle cx="201" cy="154" r="6.3"/>
<path fill="${ink}" d="M106 119l19-60q4-12 19-8l34 9 31-7q13-3 18 10l17 57z"/>
<path fill="#ff6844" d="M111 104q67 13 128 0l5 15q-69 16-138 0z"/>
<ellipse cx="175" cy="125" rx="108" ry="13" fill="${ink}"/>
<path d="M101 220l-23-56 101 35 95-35-20 54 33 22H65z" fill="${ink}" stroke="#ffb697" stroke-width="3" stroke-linejoin="round"/>
<path d="M180 201l4 37M84 170l57 55-16-2M268 170l-55 53h16" fill="none" stroke="#ffb697" stroke-width="2.6" stroke-linejoin="round"/>
<circle cx="195" cy="216" r="3.5" fill="#ffb697"/>
</g>
<g transform="rotate(-10 72 183)"><path fill="#ff6943" d="M42 183q0-22 22-22h27q23 0 23 22 0 11-10 18l5 15-18-11H65q-23 0-23-22"/><circle cx="62" cy="183" r="4"/><circle cx="78" cy="183" r="4"/><circle cx="94" cy="183" r="4"/></g>
<path d="M63 55l11 12m7-28 2 19" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`;
const shift = `
${dots(48, 166, 9, 6)}${dots(248, 59, 9, 7)}
${star(78, 67, 15)}${star(302, 211, 16, paper)}${star(228, 35, 9)}${star(46, 136, 7, paper)}
<path d="M53 145q-38 85 132 54T329 102M90 98q-43 8-53 24M287 186q35-15 46-32" stroke="${ink}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<g transform="translate(136 148) rotate(-28)">
<rect x="-51" y="-72" width="106" height="149" rx="14" />
<rect x="-55" y="-76" width="106" height="149" rx="14" stroke="${ink}" stroke-width="3" fill="${paper}"/>
<text x="-45" y="-44" font-weight="900" font-size="27">+2</text><circle r="32" fill="#9083e8"/>
</g>
<g transform="translate(226 155) rotate(26)">
<rect x="-51" y="-72" width="106" height="149" rx="14" />
<rect x="-55" y="-76" width="106" height="149" rx="14" stroke="${ink}" stroke-width="3" fill="${ink}"/>
<path d="M23-64h17v19H23zM-45 43h17v19h-17z" fill="${paper}"/><circle r="31" fill="none" stroke="${paper}" stroke-width="10"/><path d="M-24 24 24-24" stroke="${paper}" stroke-width="10"/>
</g>
<g transform="translate(181 133) rotate(-9)">
<rect x="-51" y="-77" width="116" height="162" rx="15"/>
<rect x="-58" y="-83" width="116" height="162" rx="15" fill="#9486ed" stroke="${ink}" stroke-width="3.4"/>
<path d="M-45-70h16v16h-16zM29 51h16v16H29z" fill="${ink}"/>
<g transform="rotate(46)"><path id="turnArrow" d="M-35 4v-14q0-19 19-19h21v-12l24 20L5-1v-12h-17q-7 0-7 7V4" fill="${paper}"/><use href="#turnArrow" transform="rotate(180)"/></g>
</g>
<path d="M43 190q20 44 161 5 88-24 119-63" stroke="${ink}" stroke-width="2.6" fill="none"/>
${star(288, 110, 21, paper)}${star(109, 211, 20)}${star(321, 79, 10)}`;
export function poster(word: boolean) {
  return `<svg aria-hidden="true" class="poster" viewBox="0 0 360 265" fill="${ink}">${word ? spy : shift}</svg>`;
}
export function avatar(seed: number) {
  const bg = ["#ffb08b", "#b9b3fa", "#addec8", "#f2d382", "#accfed", "#edaaba"][
    seed % 6
  ];
  return `<svg class="face" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${bg}"/><g transform="rotate(${seed % 2 ? 10 : -10} 24 24)" fill="${ink}"><ellipse cx="17" cy="20" rx="2.3" ry="4.6"/><ellipse cx="31" cy="20" rx="2.3" ry="4.6"/><path d="M15 29q9 ${seed % 3 == 1 ? 6 : 12} 18 -1" stroke="${ink}" stroke-width="2.8" stroke-linecap="round" fill="none"/></g></svg>`;
}
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const glyphs = [
  "ehhhvhh",
  "uhhuhhu",
  "fgggggf",
  "uhhhhhu",
  "vgguggv",
  "vgguggg",
  "fggnhhf",
  "hhhvhhh",
  "7111hhe",
  "hikokih",
  "ggggggv",
  "hrllhhh",
  "hpljhhh",
  "uhhuggg",
  "ehhhlid",
  "uhhukih",
  "fgg e11u",
  "v444444",
  "hhhhhhe",
  "hhhhha4",
  "hhhllla",
  "hha4ahh",
  "hha4444",
  "v1248gv",
  "eh1248v",
  "u11e11u",
  "26aiv22",
  "vggu11u",
  "eggu hhe",
  "v124888",
  "ehhehhe",
  "ehhf11e",
];
export function matrix(code: string) {
  return `<svg class="matrix" aria-label="${code}" role="img" viewBox="0 0 ${code.length * 30 - 7} 31" fill="currentColor">${[...code].map((ch, i) => [...glyphs[alphabet.indexOf(ch)].replaceAll(" ", "")].map((row, y) => Array.from({ length: 5 }, (_, x) => (parseInt(row, 32) & (16 >> x) ? `<circle cx="${2 + x * 4.5 + i * 30}" cy="${2 + y * 4.5}" r="1.85"/>` : "")).join("")).join("")).join("")}</svg>`;
}
