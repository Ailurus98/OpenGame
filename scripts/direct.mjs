import { build } from "esbuild";
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const catalog = JSON.parse(read("catalog.json"));
const template = read("index.html");

// Keep the selected case and its fall-through group. esbuild can then
// discard the helpers used exclusively by the other tables and covers.
function specialize(path, game) {
  let source = read(path);
  const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const edits = [];
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.name.getText() === "hints" &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      const hints = node.initializer;
      const selected = hints.properties.find((p) => p.name?.text === game.id);
      if (!selected) throw Error("Missing hint for " + game.id);
      return edits.push([
        hints.getStart(),
        hints.end,
        "{" + selected.getText() + "}",
      ]);
    }
    if (
      ts.isSwitchStatement(node) &&
      ["id", "k"].includes(node.expression.getText())
    ) {
      const key = node.expression.getText() === "id" ? game.id : game.art;
      let keep = false;
      for (const clause of node.caseBlock.clauses) {
        keep ||= ts.isDefaultClause(clause) || clause.expression.text === key;
        if (!keep) edits.push([clause.getStart(), clause.end]);
        if (clause.statements.length) keep = false;
      }
    } else ts.forEachChild(node, visit);
  }
  visit(tree);
  for (const [start, end, replacement = ""] of edits.reverse())
    source = source.slice(0, start) + replacement + source.slice(end);
  return { contents: source, loader: "ts", resolveDir: dirname(path) };
}

for (const game of catalog) {
  const { id, title } = game;
  const modules = {
    fleet: ["fleet"],
    harbor: ["city"],
    four: ["superludo", "teamchess"],
    roomplay: ["mafia", "signal100", "pulsegrid", "lasttrain"],
    shift: ["flip"],
    replay: [],
    table: catalog.slice(2).map((g) => g.id),
  };
  await build({
    entryPoints: ["web/main.ts"],
    bundle: true,
    minify: true,
    target: "es2022",
    outfile: "dist/play/" + id + ".js",
    loader: { ".woff2": "file" },
    plugins: [
      {
        name: "direct-game",
        setup(api) {
          api.onLoad({ filter: /catalog\.json$/ }, () => ({
            contents: JSON.stringify([game]),
            loader: "json",
          }));
          api.onLoad({ filter: /(table|covers|room)\.ts$/ }, ({ path }) =>
            specialize(path, game),
          );
          // Unused adapters are unreachable in a game-specific LAN client.
          api.onResolve({ filter: /.*/ }, ({ path }) => {
            if (
              ["qrcode", "peerjs"].includes(path) ||
              (path.startsWith("./") &&
                modules[path.slice(2)] &&
                !modules[path.slice(2)].includes(id))
            )
              return { path, namespace: "unused" };
          });
          api.onLoad({ filter: /.*/, namespace: "unused" }, () => ({
            contents: "module.exports = {}",
          }));
        },
      },
    ],
  });
  writeFileSync(
    "dist/play/" + id + ".html",
    template
      .replace("<html lang", `<html data-game="${id}" lang`)
      .replace("Game lobby", title)
      .replace(
        /<link rel="icon".*?>/,
        `<link rel="stylesheet" href="${id}.css">`,
      )
      .replace("/web/main.ts", id + ".js"),
  );
}
