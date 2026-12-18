import { poster } from "./art";
const black = "#191918",
  white = "#fffaf0",
  red = "#ff6646";
const star = (x: number, y: number, size = 16, c = black) =>
  `<path transform="translate(${x} ${y}) scale(${size / 18})" fill="${c}" d="M0-22Q2-2 18 0Q2 2 0 22Q-2 2-18 0Q-2-2 0-22"/>`;
const ring = (x: number, y: number, r: number, color = black) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const many = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const rect = (x: number, y: number, w: number, h: number, c = white, r = 12) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${black}" stroke-width="4"/>`;
const path = (d: string, c = black) => `<path d="${d}" fill="${c}"/>`;
const line = (d: string, w: number, c = black) =>
  `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const txt = (v: string, y = 157, size = 76, c = black, x = 180) =>
  `<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-size="${size}" font-weight="900">${v}</text>`;
const tilt = (shape: string, angle = -12) =>
  `<g transform="rotate(${angle} 180 130)">${shape}</g>`;
function motif(k: string, id: string) {
  const grid = many(2, (i) =>
    line(`M${148 + i * 64} 37v186M87 ${99 + i * 64}h186`, 7),
  );
  switch (k) {
    case "mask":
      return tilt(
        ring(180, 136, 100, white) +
          path("M90 106Q115 80 127 44L175 54 219 43 251 106Z") +
          line("M84 106H272", 15) +
          path(
            "M92 130Q135 115 179 142Q224 115 268 130Q262 220 179 177Q106 219 92 130",
          ) +
          path(
            "M115 146Q147 143 162 168Q125 174 115 146M244 146Q212 143 197 168Q234 174 244 146",
            white,
          ) +
          path("M163 190L180 202 198 190 180 222Z", red),
      );
    case "signal":
      return tilt(
        ring(180, 130, 98) +
          ring(180, 130, 78, white) +
          ring(180, 130, 54) +
          ring(180, 130, 30, red) +
          line("M180 130L258 52", 9, red) +
          ring(180, 130, 9, white),
      );
    case "train":
      return tilt(
        line("M125 185L102 233M235 185L258 233", 13) +
          rect(91, 34, 178, 169, black, 36) +
          rect(110, 54, 140, 83, white, 15) +
          line("M180 54V137", 8) +
          ring(130, 167, 13, red) +
          ring(230, 167, 13, red) +
          line("M163 166H197", 7, white),
      );
    case "battery":
      return tilt(
        rect(85, 69, 185, 125, white, 24) +
          rect(267, 110, 16, 43, black, 5) +
          many(3, (i) =>
            rect(100 + i * 54, 84, 46, 95, i === 2 ? red : black, 8),
          ) +
          path("M195 35L129 142H169L151 231 232 113H186Z", "#ffcd45"),
      );
    case "cross":
      return tilt(
        grid +
          line(
            "M95 47l36 36m0-36L95 83M163 114l34 34m0-34-34 34M228 180l34 34m0-34-34 34",
            13,
          ) +
          many(
            2,
            (i) =>
              ring(242 - i * 127, 64 + i * 132, 25, white) +
              ring(242 - i * 127, 64 + i * 132, 12, "var(--accent)"),
          ),
      );
    case "king":
      return tilt(
        line("M180 30v54M157 48h46", 14) +
          path(
            "M124 103Q88 48 179 82Q266 43 238 107L213 151L239 208H118L145 151Z",
          ) +
          rect(128, 137, 104, 20, white) +
          rect(107, 198, 146, 26, black) +
          line("M133 91l17 28", 7, white),
      );
    case "horse":
      return tilt(
        path(
          "M103 209Q107 166 158 122L122 139 88 115 154 59 157 23 193 52Q271 49 251 206Z",
        ) +
          rect(96, 199, 167, 24, black) +
          ring(161, 86, 7, white) +
          line("M195 77q34 14 32 61", 10, white),
      );
    case "drop":
    case "stones":
    case "disc":
    case "discs":
      return tilt(
        rect(92, 40, 180, 180, black, 24) +
          rect(86, 32, 180, 180, white, 24) +
          many(9, (i) => {
            const x = 119 + (i % 3) * 56,
              y = 65 + Math.floor(i / 3) * 56;
            return (
              ring(x, y, 23, black) +
              ring(
                x,
                y - 3,
                20,
                (i + id.length) % 3 === 0
                  ? red
                  : (i + id.length) % 2
                    ? black
                    : "var(--accent)",
              ) +
              (id === "merge"
                ? txt(String(2 ** ((i % 4) + 1)), y + 6, 22, white, x)
                : "")
            );
          }),
      );
    case "ship":
      return tilt(
        ring(180, 132, 105, "#183647") +
          ring(180, 132, 84, "#21526a") +
          ring(180, 132, 62, "#183647") +
          line("M180 40V225M85 132H274", 2, "#72b3bc") +
          path("M180 132L220 52Q256 68 268 112Z", "#348e8d") +
          line("M180 132L263 96", 4, "#81eed5") +
          ring(227, 99, 7, "#ffe292") +
          path("M59 125H202L237 108L303 118L257 154H94Z", white) +
          path("M117 125L122 97H152L162 66H175L180 93H202V125Z", white) +
          rect(133, 92, 57, 19, black, 4) +
          line("M242 115L274 91", 8, white) +
          many(3, (i) => ring(131 + 28 * i, 139, 5, black)) +
          line("M68 171q18-16 36 0t36 0t36 0t36 0t36 0t36 0", 9, "#91efe0"),
        -10,
      );
    case "spade":
    case "fan":
    case "run":
    case "heart":
    case "rainbow":
      return many(3, (i) =>
        tilt(
          rect(132, 66, 112, 154, black) +
            rect(126, 58, 112, 154, i === 1 ? black : white) +
            txt(
              i === 2
                ? (
                    {
                      texas: "A",
                      blackjack: "21",
                      bigtwo: "2",
                      hearts: "♥",
                      prism: "0",
                    } as Record<string, string>
                  )[id] || "K"
                : "7",
              164,
              72,
              i === 1 ? white : red,
            ) +
            ring(144, 79, 7, red),
          i * 27 - 32,
        ),
      );
    case "eight":
    case "cue":
      return tilt(
        ring(167, 137, 91) +
          ring(157, 129, 51, white) +
          txt(k === "eight" ? "8" : "15", 151, 65, black, 157) +
          line("M230 230L295 31", 14, "#aa6638") +
          line("M283 67l12-36", 14, white),
        12,
      );
    case "snake":
      return (
        line("M90 201h74v-62h-46V68h105v69h37", 38) +
        ring(258, 129, 4, white) +
        ring(258, 145, 4, white) +
        ring(224, 201, 17, red)
      );
    case "moon":
      return (
        ring(183, 122, 94, white) +
        path("M88 218L102 80 158 125 193 122 250 74 269 218Z") +
        path("M122 143l42 19-36-1M225 143l-42 19 36-1", white) +
        ring(175, 192, 13, red)
      );
    case "ludo":
      return tilt(
        rect(86, 34, 188, 188, white, 18) +
          many(4, (i) => {
            const x = 102 + (i % 2) * 86,
              y = 50 + Math.floor(i / 2) * 86;
            return (
              rect(x, y, 70, 70, [red, "#60d6a4", "#70adff", "#ffcf56"][i]) +
              many(4, (j) =>
                ring(
                  x + 21 + (j % 2) * 28,
                  y + 21 + Math.floor(j / 2) * 28,
                  8,
                  black,
                ),
              )
            );
          }) +
          ring(180, 128, 17, black) +
          star(180, 128, 10, white),
      );
    case "teams":
      return tilt(
        many(
          4,
          (i) =>
            '<g transform="rotate(' +
            i * 90 +
            ' 180 130)">' +
            path(
              "M148 98L140 49 160 65 180 32 200 65 220 49 212 98Z",
              i % 2 ? black : white,
            ) +
            line("M148 105H212", 6) +
            "</g>",
        ) + star(180, 130, 16, red),
      );
    case "plane":
      return tilt(
        path("M60 143L296 46 220 223 168 165 110 208 118 158Z") +
          path("M119 158L278 63 166 164 117 203Z", white),
      );
    case "pen":
      return tilt(
        rect(160, 27, 48, 158, red, 5) +
          path("M160 185l24 48 24-48Z") +
          line("M159 65h49", 12, white) +
          line("M158 230q-80 4-49-25", 6),
        31,
      );
    case "tower":
      return many(
        3,
        (i) =>
          rect(
            78 + i * 67,
            100 - i * 32,
            66,
            110 + i * 32,
            i === 1 ? black : white,
          ) +
          many(6, (j) =>
            rect(
              90 + i * 67 + (j % 2) * 25,
              114 - i * 32 + Math.floor(j / 2) * 23,
              13,
              12,
              red,
              0,
            ),
          ),
      );
    case "crown":
      return tilt(
        path("M91 175L74 78 137 113 181 38 220 111 287 78 263 175Z") +
          rect(92, 185, 170, 27) +
          ring(178, 134, 16, red),
      );
    case "spark":
    case "bolt":
      return tilt(
        ring(180, 137, 94, white) +
          path("M180 29L105 149H166L146 236 251 104H193L222 29Z", black) +
          star(246, 65, 29, red),
      );
    case "planet":
      return tilt(
        ring(180, 131, 83, black) +
          ring(150, 94, 21, white) +
          line("M96 115Q-10 168 178 154T269 111", 11, red),
      );
    case "bomb":
      return (
        ring(169, 153, 79) +
        rect(148, 53, 42, 32, black) +
        line("M167 59q19-52 64-19", 9) +
        star(242, 42, 28, red) +
        ring(143, 125, 13, white)
      );
    case "bubble":
      return tilt(
        path("M74 116A106 79 0 1 1 155 194L95 226 108 175Q74 156 74 116") +
          many(3, (i) => ring(141 + i * 40, 117, 12, i === 2 ? red : white)),
      );
    case "lock":
      return (
        line("M130 111V81a50 50 0 0 1 100 0v30", 20) +
        rect(90, 99, 180, 116, black, 25) +
        txt("???", 180, 66, white)
      );
    case "dice":
      return tilt(
        rect(96, 50, 181, 181, black, 37) +
          rect(86, 39, 181, 181, white, 37) +
          many(5, (i) =>
            ring(
              [127, 226, 175, 127, 226][i],
              [82, 82, 130, 178, 178][i],
              17,
              i === 2 ? red : black,
            ),
          ),
      );
    default:
      return tilt(
        many(3, (i) =>
          rect(96 + i * 18, 60 - i * 8, 141, 171, i === 2 ? white : black, 18),
        ) +
          (k === "calc"
            ? txt("9", 160, 84)
            : many(6, (i) =>
                ring(
                  171 + (i % 2) * 56,
                  88 + Math.floor(i / 2) * 43,
                  16,
                  i % 3 ? black : red,
                ),
              )),
      );
  }
}
export function cover(id: string, k: string) {
  if (k === "spy" || k === "flip") return poster(k === "spy");
  return `<svg aria-hidden="true" class="poster" viewBox="0 0 360 265">${many(48, (i) => ring(55 + (i % 8) * 7, 70 + Math.floor(i / 8) * 7, 1.7, "#19191860"))}${many(42, (i) => ring(241 + (i % 7) * 7, 158 + Math.floor(i / 7) * 7, 1.6, "#19191860"))}${star(54, 160, 16)}${star(271, 52, 14, white)}${star(305, 119, 9)}${star(90, 216, 18, white)}${motif(k, id)}</svg>`;
}
