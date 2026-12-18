// Original vector city models in a common 2:1 axonometric projection.
const times = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const group = (x: number, y: number, content: string) =>
  `<g transform="translate(${x} ${y})">${content}</g>`;
const ink = "#172d3e",
  ivory = "#fff5dc";
const palette = [
  ["#fda16c", "#b44f44"],
  ["#95dac8", "#388c91"],
  ["#a4badd", "#556995"],
  ["#ffd371", "#cb774d"],
  ["#f5b5af", "#bd6277"],
  ["#5f95ac", "#2a5169"],
];
function slab(w: number, h: number, side: string, shade: string, roof = ivory) {
  return (
    path(`M0 0l-${w} -${w / 2}v-${h}l${w} ${w / 2}z`, side) +
    path(`M0 0l${w} -${w / 2}v-${h}l-${w} ${w / 2}z`, shade) +
    path(`M0 -${h}l-${w} -${w / 2} ${w} -${w / 2} ${w} ${w / 2}z`, roof)
  );
}
function tower(w: number, h: number, c: number, style = 0) {
  const [lit, shade] = palette[c % 6];
  const rows = Math.max(1, Math.floor((h - 5) / 11));
  const face = (dir: number) =>
    `<g transform="matrix(${dir} -.5 0 1 0 0)">${times(rows, (j) => {
      const y = -h + 5 + j * 11;
      return style === 1
        ? path(`M2 ${y}h${w - 4}v5H2z`, dir === 1 ? ink : "#405665")
        : times(Math.max(1, Math.floor(w / 8)), (k) =>
            path(
              `M${3 + k * 8} ${y}h4v6h-4z`,
              (k + j + c) % 5 === 0 ? "#fff1a4" : dir === 1 ? ink : "#395064",
            ),
          );
    })}</g>`;
  let top = slab(w + 1, 3, ivory, "#cfc2b2");
  if (style === 2)
    top +=
      path(`M-${w + 1} -${w / 2 + 3}L0 -${w + 16}V-3z`, "#fa7551") +
      path(`M${w + 1} -${w / 2 + 3}L0 -${w + 16}V-3z`, "#9c3b42");
  else top += group(0, -w * 0.36, slab(w * 0.4, 6, lit, shade));
  return slab(w, h, lit, shade) + face(1) + face(-1) + group(0, -h, top);
}
export function miniature(i: number, level: number) {
  return `<svg class="miniBlock" aria-hidden="true" viewBox="-44 -65 88 70">${group(-16, -13, tower(15, 16 + ((i * 7) % 19), 5, 1))}${group(10, -3, tower(19, 15 + level * 6 + (i % 3) * 4, i % 5, level ? 1 : i % 3))}</svg>`;
}
export function marker(j: number) {
  const paths = [
    "M2 10h20l-4 8H6zM7 8V4h9v4z",
    "M4 20L12 2l8 18-8-4z",
    "M2 11l8-2 1-7h2l1 7 8 2v3l-8-1-1 5 3 2v2l-4-1-4 1v-2l3-2-1-5-8 1z",
    "M2 12l3-6h14l3 6v6h-3v2h-3v-2H8v2H5v-2H2zm4-1h12l-1-3H7z",
    "M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0M7 17l7-4 3-7-7 4z",
    "M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z",
  ];
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[j]}" fill="${ink}" fill-rule="evenodd"/></svg>`;
}
function landmark(i: number) {
  if (i === 0)
    return (
      times(3, (k) =>
        group((k - 1) * 56, -Math.abs(k - 1) * 7, tower(23, 111, 5, 1)),
      ) +
      path("M-93-149Q-15-166 94-147L74-128H-68Z", ivory) +
      path("M-86-149Q-15-166 90-147L69-142H-62Z", "#599f68") +
      times(6, (k) => tree(-54 + k * 21, -148 - Math.sin(k * 0.6) * 7, 0.6))
    );
  if (i === 15 || i === 21)
    return (
      tower(12, 119, i === 15 ? 0 : 2, 1) +
      group(0, -108, slab(32, 13, "#ff7546", "#a13735")) +
      path("M-5-133L0-196 6-133Z", ink) +
      path("M-2-166L0-198 3-166Z", "#e24634")
    );
  if (i === 18)
    return (
      slab(75, 10, ivory, ink) +
      times(4, (j) =>
        group(
          -46 + j * 30,
          -26,
          path("M-18 0Q-6-45-30-84Q20-68 24-4Z", ivory) +
            path("M-18 0Q3-26-30-84Q20-44 12-1Z", "#a2c1cc"),
        ),
      )
    );
  if (i === 16)
    return times(4, (k) => group(0, -k * 30, tower(38 - 6 * k, 20, 0, 2)));
  if (i === 25 || i === 22 || i === 27)
    return (
      tower(23, 114, 3) +
      group(0, -113, tower(24, 19, 5, 2)) +
      `<circle cx="-12" cy="-109" r="9" fill="${ivory}"/><path d="M-12-116v7l6 3" stroke="${ink}" stroke-width="2" fill="none"/>`
    );
  if ([7, 11, 12, 13, 23, 4].includes(i))
    return (
      tower(53, 42, i % 5) +
      group(
        0,
        -71,
        path(
          "M-32 0Q-34-25 0-47Q34-25 32 0Q0 21-32 0",
          i === 13 ? "#ed836e" : ivory,
        ) + path("M0-47Q38-19 32 0Q13 12 0 10Q26-10 0-47", "#c6a584"),
      ) +
      times(2, (j) => group(j ? 44 : -44, -17, tower(11, 75, 3, 2)))
    );
  return (
    tower(40, 60, i, 1) +
    group(0, -75, tower(27, 48, i + 1, 1)) +
    group(0, -132, tower(14, 25, i + 2)) +
    path("M-3-164L0-194 3-164Z", ink)
  );
}
function tree(x: number, y: number, size = 1) {
  return group(
    x,
    y,
    `<g transform="scale(${size})"><ellipse rx="12" ry="5" fill="#3a7363"/><path d="M0 0v-18" stroke="${ink}" stroke-width="4"/><ellipse cy="-21" rx="11" ry="16" fill="#25806a"/><ellipse cx="-4" cy="-25" rx="7" ry="11" fill="#8bcb74"/></g>`,
  );
}
const cache = new Map<string, string>();
export function cityscape(
  i: number,
  name: string,
  zone: string,
  level: number,
) {
  const key = i + "-" + level;
  if (cache.has(key)) return cache.get(key)!;
  const dawn = i % 3 === 1,
    water = dawn ? "#549eb9" : "#4baea9";
  const city = times(9, (j) => {
    const x = (j - 4) * 64;
    const h = 34 + ((i * 21 + j * 13) % 59);
    return group(x, 116 - Math.abs(x) * 0.1, tower(30, h, (i + j) % 6, 1));
  });
  const low = [1, 2, 4, 5, 7, 8, 13, 16, 22, 23, 26, 27].includes(i);
  const buildings = times(6, (j) => {
    const side = j % 2 ? 1 : -1,
      k = Math.floor(j / 2);
    return group(
      side * (212 - k * 52),
      138 + k * 22,
      tower(
        33,
        26 +
          ((i * 17 + j * 31) % 45) +
          (low ? 0 : 26) +
          (k === 2 ? level * 7 : 0),
        (i + j) % 5,
        low ? 2 : j % 2,
      ),
    );
  });
  const svg = `<svg class="skyline" viewBox="0 -4 600 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <rect width="600" height="330" fill="${water}"/>
 ${times(80, (k) => `<rect x="${(k * 271) % 601}" y="${(k * 83) % 330}" width="${8 + (k % 5) * 5}" height="2" rx="1" fill="#d2ffed" opacity=".5"/>`)}
 ${group(300, 0, group(0, 299, slab(370, 16, "#39596a", ink, "#ebd7b4")) + group(0, 279, slab(365, 4, "#ebc781", "#ede2d4", "#638f73")) + city)}
 <path d="M-20 72L300 232 620 72" stroke="#fbe6c3" stroke-width="52" fill="none"/>
 <path d="M-20 72L300 232 620 72" stroke="#364b59" stroke-width="37" fill="none"/>
 <path d="M-20 72L300 232 620 72" stroke="#fef2cd" stroke-dasharray="10 8" stroke-width="2" fill="none"/>
 ${group(300, 0, buildings + group(0, 191, landmark(i)))}
 ${times(12, (k) => tree(k < 6 ? 12 + k * 48 : 588 - (k - 6) * 48, 126 + (k % 6) * 24, 0.83))}
 <g class="hcTram">${group(0, 0, slab(10, 10, "#ffbd39", "#f56e4e") + group(0, -12, slab(7, 5, "#a9d4da", ink)))}</g>
 ${group(448, 274, `<g class="hcBoat">${slab(23, 9, ivory, ink) + group(0, -16, slab(14, 9, "#ff9263", "#de6050"))}<path d="M0-24V-61L-22-29Z" fill="#fff8dc"/></g>`)}
 <path d="M378 271l-68-8 61 15-38 2 45 4" opacity=".6" fill="#d2ffed"/>
 </svg>`;
  const cityName = i === 0 ? "Singapore" : name;
  const result = `<div class="hcVista">${svg}<span class="placeTag">${cityName} · ${i === 0 ? "Marina Bay" : zone}</span></div>`;
  cache.set(key, result);
  return result;
}
