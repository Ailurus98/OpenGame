import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

// Only fallback games belong in QuickJS. City and Team Chess use separate
// local adapters. Rust tests verify the split against the live catalog.
const keys = [
  "chess",
  "texas",
  "doudizhu",
  "paodekuai",
  "guandan",
  "mahjong-sichuan",
  "mahjong-cantonese",
  "bigtwo",
  "hearts",
  "blackjack",
  "werewolf",
  "liarsdice",
];
await build({
  define: { OPENGAME_EMBEDDED: "true" },
  minifySyntax: true,
  stdin: {
    contents:
      "globalThis.rules={" +
      keys
        .map(
          (id) =>
            JSON.stringify(id) +
            ':require("./rules/gamenest/games/' +
            id +
            '.js")',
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
