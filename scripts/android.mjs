import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

// Keep generated Gradle projects disposable. Apply the same LAN settings after each init.
const main = "src-tauri/gen/android/app/src/main";
const manifest = join(main, "AndroidManifest.xml");
if (!existsSync(manifest)) {
  const run = spawnSync(
    process.execPath,
    ["node_modules/@tauri-apps/cli/tauri.js", "android", "init", "--ci"],
    { stdio: "inherit" },
  );
  if (run.status !== 0) process.exit(run.status ?? 1);
}
let xml = readFileSync(manifest, "utf8");
for (const permission of [
  "INTERNET",
  "ACCESS_NETWORK_STATE",
  "ACCESS_LOCAL_NETWORK",
]) {
  const key = "android.permission." + permission;
  if (!xml.includes(key))
    xml = xml.replace(
      "<application",
      `<uses-permission android:name="${key}" />\n    <application`,
    );
}
// The WebView loads the Axum server at an ephemeral loopback port.
xml = xml
  .replace(/\s+android:usesCleartextTraffic="[^"]*"/g, "")
  .replace("<application", '<application android:usesCleartextTraffic="true"');
writeFileSync(manifest, xml);
const path = readdirSync(main, { recursive: true }).find((f) =>
  f.endsWith("MainActivity.kt"),
);
if (!path) throw Error("Tauri MainActivity.kt not found");
const file = join(main, path);
let src = readFileSync(file, "utf8");
if (!src.includes("FLAG_KEEP_SCREEN_ON")) {
  const setup = `
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val permission = "android.permission.ACCESS_LOCAL_NETWORK"
        if (android.os.Build.VERSION.SDK_INT >= 37 && applicationInfo.targetSdkVersion >= 37 &&
            checkSelfPermission(permission) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(permission), 71)
        }`;
  if (src.includes("super.onCreate(")) {
    src = src.replace(/super\.onCreate\([^)]*\)/, (m) => m + setup);
  } else {
    src = src.replace(
      /class MainActivity\s*:\s*TauriActivity\(\)\s*(?:\{\s*\})?\s*$/,
      (m) =>
        m.split("{")[0].trimEnd() +
        ` {
    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)${setup}
    }
}`,
    );
  }
  if (!src.includes("FLAG_KEEP_SCREEN_ON"))
    throw Error("Check the generated MainActivity template");
  writeFileSync(file, src);
}
console.log("Android host configured for foreground LAN play.");
