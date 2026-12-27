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
  const gold = "#ffcf4f",
    blue = "#3369d9",
    teal = "#39c9a2";
  const oval = (x: number, y: number, rx: number, ry: number, c: string) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${black}" stroke-width="5"/>`;
  const ball = (x: number, y: number, r: number, c: string) =>
    ring(x, y, r, black) +
    ring(x, y - 2, r - 4, c) +
    ring(x - r * 0.32, y - r * 0.4, r * 0.16, white);
  const card = (
    x: number,
    y: number,
    label: string,
    color: string,
    angle: number,
  ) =>
    `<g transform="rotate(${angle} ${x} ${y})">` +
    rect(x - 49, y - 67, 108, 148, black) +
    rect(x - 54, y - 74, 108, 148, white) +
    txt(label, y + 23, 64, color, x) +
    ring(x - 36, y - 55, 6, color) +
    ring(x + 36, y + 55, 6, color) +
    "</g>";
  const heart = path(
    "M180 221L90 136C35 65 131 9 180 81C229 9 325 65 270 136Z",
    red,
  );
  switch (id) {
    case "checkers":
      return tilt(
        path("M56 179L184 110 306 175 177 246Z") +
          many(3, (i) =>
            path(`M${60 + i * 41} ${179 - i * 22}l40-22 40 22-40 22Z`, white),
          ) +
          many(
            3,
            (i) =>
              oval(175, 170 - i * 32, 78, 34, black) +
              oval(175, 158 - i * 32, 78, 34, i === 1 ? white : red),
          ) +
          line(
            "M130 95L151 100 144 78 173 94 191 75 199 96 222 86 205 111H150Z",
            5,
          ) +
          line("M98 54L78 34M123 42L119 22M73 82L51 76", 7),
        -6,
      );
    case "connect4":
      return (
        rect(66, 79, 234, 136, black, 16) +
        rect(61, 72, 234, 136, blue, 16) +
        many(28, (i) => {
          const x = 82 + (i % 7) * 32,
            y = 92 + Math.floor(i / 7) * 32;
          return (
            ring(x, y, 14) +
            ring(
              x,
              y + 1,
              11,
              [16, 19, 21, 22, 25, 27].includes(i)
                ? gold
                : [10, 15, 17, 18, 23, 24, 26].includes(i)
                  ? red
                  : white,
            )
          );
        }) +
        rect(51, 203, 54, 17, black) +
        rect(251, 203, 54, 17, black) +
        ball(178, 40, 20, red) +
        line("M145 31v22M211 21v27", 5)
      );
    case "gomoku":
      return tilt(
        rect(84, 34, 192, 192, gold, 8) +
          many(5, (i) =>
            line(`M${104 + i * 38} 54v152M104 ${54 + i * 38}h152`, 2),
          ) +
          many(5, (i) => ring(104 + i * 38, 206 - i * 38, 17)) +
          many(
            4,
            (i) =>
              ring([104, 142, 180, 218][i], [130, 92, 168, 130][i], 17) +
              ring([104, 142, 180, 218][i], [130, 92, 168, 130][i], 14, white),
          ) +
          line("M104 206L256 54", 5, red),
        6,
      );
    case "go9":
      return (
        path("M57 138Q66 233 145 233Q225 229 233 138Z") +
        oval(145, 138, 88, 43, "#996039") +
        many(10, (i) =>
          ball(
            89 + (i % 4) * 35 + Math.floor(i / 4) * 12,
            136 - Math.floor(i / 4) * 21,
            21,
            white,
          ),
        ) +
        path("M161 81Q175 155 226 154Q285 153 300 81Z", "#905329") +
        oval(230, 80, 69, 36, gold) +
        many(6, (i) =>
          ball(
            189 + (i % 3) * 36 + Math.floor(i / 3) * 8,
            82 - Math.floor(i / 3) * 27,
            21,
            black,
          ),
        ) +
        ball(255, 197, 26, black)
      );
    case "reversi":
      return tilt(
        oval(175, 195, 83, 31, black) +
          oval(175, 186, 83, 31, white) +
          line(
            "M77 147Q41 50 151 36M131 22L151 36 137 59M271 67Q317 163 254 177M262 151L254 177 279 182",
            8,
          ) +
          tilt(
            oval(176, 106, 82, 43, white) +
              path("M94 106A82 43 0 0 1 258 106Z"),
            -34,
          ),
        5,
      );
    case "merge":
      return tilt(
        rect(66, 40, 84, 84, white) +
          txt("2", 103, 59, black, 108) +
          rect(209, 40, 84, 84, white) +
          txt("2", 103, 59, black, 251) +
          line("M165 82h29M179 68v28", 8) +
          rect(130, 132, 105, 105, black) +
          rect(124, 125, 105, 105, red) +
          txt("4", 206, 82, white, 176),
      );
    case "texas":
      return (
        card(143, 125, "A", black, -23) +
        card(220, 130, "A", red, 17) +
        ring(132, 182, 51) +
        ring(132, 182, 46, red) +
        many(
          8,
          (i) =>
            `<g transform="rotate(${45 * i} 132 182)">${line("M132 141v9", 9, white)}</g>`,
        ) +
        ring(132, 182, 26) +
        star(132, 182, 15, white)
      );
    case "blackjack":
      return tilt(
        ring(180, 130, 103) +
          ring(180, 130, 91, teal) +
          ring(180, 130, 78) +
          txt("21", 164, 98, white) +
          star(180, 67, 12, gold) +
          line("M148 186h64", 7, red),
      );
    case "bigtwo":
      return tilt(
        txt("2", 216, 236) +
          path("M233 33L279 97 233 161 187 97Z", red) +
          star(233, 97, 19, white),
        9,
      );
    case "hearts":
      return tilt(
        heart +
          line("M172 61L149 127 192 119 166 195", 10, white) +
          line("M99 90Q102 68 126 70", 7, white),
      );
    case "paodekuai":
      return tilt(
        line("M40 100h88M62 134h58M31 168h81", 10) +
          card(194, 135, "7", red, 18) +
          path("M210 136Q251 65 323 71Q289 169 216 179Z", black) +
          line("M233 146l44-44M255 150l31-30", 6, white),
        -10,
      );
    case "guandan":
      return tilt(
        many(
          4,
          (i) =>
            rect(
              84 + (i % 2) * 97,
              37 + Math.floor(i / 2) * 97,
              85,
              85,
              i % 3 === 0 ? black : white,
            ) +
            txt(
              i % 3 === 0 ? "A" : "K",
              101 + Math.floor(i / 2) * 97,
              59,
              i % 3 === 0 ? white : red,
              126 + (i % 2) * 97,
            ),
        ) + star(175, 129, 35, gold),
      );
    case "doudizhu":
      return tilt(
        path("M78 109L66 43 140 78 180 19 220 78 294 43 282 109Z", red) +
          many(3, (i) => ring([66, 180, 294][i], [43, 19, 43][i], 12, gold)) +
          rect(91, 96, 178, 121, white, 55) +
          rect(81, 88, 198, 26, black) +
          ring(144, 145, 9) +
          ring(216, 145, 9) +
          path(
            "M180 173Q153 140 108 188Q158 207 180 181Q202 207 252 188Q207 140 180 173",
          ),
      );
    case "oldmaid":
      return tilt(
        ring(180, 57, 39) +
          ring(180, 130, 91) +
          ring(180, 151, 73, white) +
          many(
            2,
            (i) =>
              ring(142 + i * 76, 144, 36) +
              ring(142 + i * 76, 144, 29, gold) +
              ring(142 + i * 76, 144, 11),
          ) +
          line("M162 191q18 13 36 0", 7, red) +
          path("M180 64L137 36V92L180 73 223 92V36Z", red),
      );
    case "prism":
      return (
        path("M181 26L58 219H304Z") +
        path("M181 52L85 205H277Z", white) +
        many(4, (i) =>
          line(`M193 133L304 ${67 + i * 37}`, 16, [red, gold, teal, blue][i]),
        ) +
        line("M48 133H193", 13) +
        star(183, 133, 33, black)
      );
    case "mahjong-sichuan":
      return tilt(
        rect(106, 40, 154, 193, teal) +
          rect(100, 28, 154, 193, white) +
          many(3, (i) =>
            many(3, (j) =>
              rect(125 + i * 43, 53 + j * 48, 18, 41, i === 1 ? red : teal, 7),
            ),
          ),
      );
    case "mahjong-cantonese":
      return tilt(
        rect(92, 45, 178, 186, black) +
          rect(86, 34, 178, 186, white) +
          many(5, (i) => {
            const x = [131, 217, 174, 131, 217][i],
              y = [79, 79, 127, 174, 174][i];
            return (
              ring(x, y, 28, i === 2 ? red : blue) +
              ring(x, y, 18, white) +
              ring(x, y, 11)
            );
          }),
        11,
      );
    case "runs":
      return tilt(
        rect(52, 169, 258, 41, black) +
          many(
            3,
            (i) =>
              rect(65 + i * 78, 72, 74, 112, white) +
              txt(String(7 + i), 151, 66, red, 102 + i * 78),
          ) +
          line("M128 50h102m-16-14 16 14-16 14", 7),
        -6,
      );
    case "tray":
      return (
        ring(116, 119, 35) +
        ring(244, 119, 35) +
        many(9, (i) =>
          ring(
            180 + 70 * Math.cos(i * 0.698),
            127 + 67 * Math.sin(i * 0.698),
            39,
            white,
          ),
        ) +
        rect(118, 85, 124, 117, black, 50) +
        ring(155, 132, 9, white) +
        ring(205, 132, 9, white) +
        oval(180, 175, 37, 22, "#ffb89d") +
        ring(166, 174, 5) +
        ring(194, 174, 5)
      );
    case "sudoku":
      return tilt(
        rect(85, 35, 190, 190, white, 9) +
          rect(149, 99, 62, 62, gold, 0) +
          grid +
          many(9, (i) =>
            txt(
              "4 869  23"[i],
              85 + Math.floor(i / 3) * 64,
              48,
              i === 4 ? red : black,
              117 + (i % 3) * 63,
            ),
          ),
        5,
      );
    case "minesweeper":
      return (
        many(4, (i) => tilt(line("M87 143H273", 17), i * 45)) +
        ring(180, 143, 66) +
        ring(151, 118, 13, white) +
        line("M240 161V28", 9) +
        path("M244 30L317 60 244 90Z", red) +
        rect(207, 159, 68, 16, black)
      );
    case "truth":
      return tilt(
        oval(180, 135, 108, 100, black) +
          path("M180 35A108 100 0 0 1 180 235Z", red) +
          txt("?", 159, 89, white, 123) +
          txt("!", 159, 89, white, 235) +
          line("M180 16V209", 9) +
          path("M180 14L152 68H208Z") +
          ball(180, 135, 20, gold),
      );
    case "undercover":
      return tilt(
        line("M209 169L272 229", 31) +
          ring(154, 110, 88) +
          ring(154, 110, 72, white) +
          path("M88 110Q154 31 220 110Q154 189 88 110") +
          ring(154, 110, 31, teal) +
          ring(154, 110, 19) +
          ring(145, 100, 7, white),
        8,
      );
    case "snooker":
      return (
        many(4, (row) =>
          many(row + 1, (col) =>
            ball(180 + (col - row / 2) * 53, 51 + row * 47, 27, red),
          ),
        ) +
        ball(180, 232, 23, black) +
        ball(80, 83, 23, blue) +
        ball(280, 83, 23, gold)
      );
    case "fuse":
      return tilt(
        path(
          "M82 122L81 40 147 80H209L279 40 276 150Q268 221 180 221Q80 221 82 122",
        ) +
          ring(137, 133, 24, gold) +
          ring(223, 133, 24, gold) +
          ring(137, 133, 9) +
          ring(223, 133, 9) +
          path("M166 166h28l-14 15Z", red) +
          line("M73 168l48 5M287 168l-48 5M184 79q-19-46 29-41", 7) +
          star(218, 36, 24, red),
      );
    case "numberbomb":
      return tilt(
        rect(76, 57, 210, 153, black, 28) +
          line("M123 60Q130 9 174 50T246 47", 9, red) +
          rect(90, 80, 182, 83, white) +
          txt("03", 145, 70, red) +
          many(3, (i) => ring(154 + i * 27, 184, 7, i ? white : red)),
      );
  }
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
    case "eight":
      return tilt(
        ring(167, 137, 91) +
          ring(157, 129, 51, white) +
          txt("8", 151, 65, black, 157) +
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
      return star(180, 130, 82);
  }
}
export function cover(id: string, k: string) {
  if (k === "spy" || k === "flip") return poster(k === "spy");
  return `<svg aria-hidden="true" class="poster" viewBox="0 0 360 265">${many(48, (i) => ring(55 + (i % 8) * 7, 70 + Math.floor(i / 8) * 7, 1.7, "#19191860"))}${many(42, (i) => ring(241 + (i % 7) * 7, 158 + Math.floor(i / 7) * 7, 1.6, "#19191860"))}${star(54, 160, 16)}${star(271, 52, 14, white)}${star(305, 119, 9)}${star(90, 216, 18, white)}${motif(k, id)}</svg>`;
}
