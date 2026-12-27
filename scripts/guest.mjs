// A portable guest page. Friends can open it in a browser without installing
// the host application or fetching its assets from a LAN address.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const { outputFiles } = await build({
  entryPoints: ["web/main.ts"],
  bundle: true,
  target: "es2022",
  minify: true,
  loader: { ".woff2": "dataurl" },
  outfile: "guest.js",
  write: false,
});
const script = outputFiles.find((f) => f.path.endsWith(".js")).text;
const css = outputFiles.find((f) => f.path.endsWith(".css")).text;
const hash = createHash("sha256").update(script).digest("base64");
const notices = [
  "peerjs",
  "peerjs-js-binarypack",
  "eventemitter3",
  "webrtc-adapter",
  "sdp",
]
  .map(
    (pkg) =>
      pkg +
      "\n" +
      read(
        "node_modules/" +
          pkg +
          (pkg === "webrtc-adapter" ? "/LICENSE.md" : "/LICENSE"),
      ),
  )
  .join("\n\n");
writeFileSync("dist/PeerJS.txt", notices);
const licenses = [
  read("LICENSE"),
  read("public/DM-Sans-LICENSE.txt"),
  read("public/qrcode-LICENSE.txt"),
  notices,
].join("\n\n");
const html = read("index.html")
  .replace('<html lang="en"', '<html data-guest lang="en"')
  .replace("Game lobby", "Join by code")
  .replace(
    /<link rel="icon".*?>/,
    () => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src wss://0.peerjs.com; base-uri 'none'; form-action 'none'">
    <style>${css}</style>`,
  )
  .replace(
    /<script type="module".*?<\/script>/,
    () => `<script>${script}</script>
    <!-- ${licenses.replaceAll("--", "—")} -->`,
  );
writeFileSync("dist/OpenGame-Join.html", html);
