import gen from "../rules/gamenest/games/lib/sudoku-gen.js";
const puzzles = Array.from({ length: 48 }, () => gen.generateSudoku());
import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const keys = readdirSync("rules/gamenest/games").filter(
  (x) =>
    x.endsWith(".js") && !["pool.js", "flightchess.js", "chinesechess.js"].includes(x),
);
await build({
  stdin: {
    contents:
      "globalThis.puzzles=" +
      JSON.stringify(puzzles) +
      ";globalThis.rules={" +
      keys
        .map(
          (f) =>
            JSON.stringify(f.slice(0, -3)) +
            ':require("./rules/gamenest/games/' +
            f +
            '")',
        )
        .join(",") +
      '}; globalThis.advance=require("./rules/engine.cjs")',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "neutral",
  format: "iife",
  target: "es2020",
  outfile: "target/rules.js",
});
writeFileSync(
  "public/GameNest.txt",
  [
    "Selected GameNest rule modules • Apache 2.0",
    "https://github.com/absswds/GameNest/tree/2b3502e30592a348dcc3735764a4bab578137bba",
    "Only the chess.js dependency from the upstream notice is included.",
    ...["NOTICE", "LICENSE", "games/vendor/chessjs.js"].map(
      (f) => readFileSync("rules/gamenest/" + f, "utf8").split("*/")[0],
    ),
  ].join("\n\n"),
);
