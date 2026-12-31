import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

// Use independent app processes. Only PeerJS signalling is simulated by
// default. WebRTC, the two Rust servers, and the page code are real.
const live = process.argv.includes("--live");
const standalone = process.argv.includes("--guest");
const peers = new Map(),
  servers = [],
  errors = [];
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const click = (page, id) =>
  page
    .locator('[data-do="' + id + '"]')
    .first()
    .click();
async function launchServer() {
  const proc = spawn(process.env.WEB_HOST || "./target/debug/opengame", {
    env: { ...process.env, PORT: "0" },
  });
  servers.push(proc);
  const [line] = await once(proc.stdout, "data");
  return line.toString().split("window: ")[1].trim();
}
async function app(file = false) {
  const url = file
    ? pathToFileURL("dist/OpenGame-Join.html").href
    : await launchServer();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(25000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  if (!live) {
    await page.addInitScript(() => {
      window.RTCPeerConnection = class extends RTCPeerConnection {
        createDataChannel(...args) {
          const channel = super.createDataChannel(...args);
          window.dropConnection = () => channel.close();
          return channel;
        }
        constructor(config) {
          super({ ...config, iceServers: [] });
        }
      };
    });
    await page.routeWebSocket("wss://0.peerjs.com/**", (ws) => {
      const id = new URL(ws.url()).searchParams.get("id");
      peers.set(id, ws);
      ws.onClose(() => {
        if (peers.get(id) === ws) peers.delete(id);
      });
      ws.onMessage((raw) => {
        const msg = JSON.parse(raw);
        if (msg.type === "HEARTBEAT") return;
        const dest = peers.get(msg.dst);
        if (dest) dest.send(JSON.stringify({ ...msg, src: id }));
        else ws.send(JSON.stringify({ type: "EXPIRE", src: msg.dst }));
      });
      ws.send(JSON.stringify({ type: "OPEN" }));
    });
  }
  await page.goto(url);
  if (await page.locator(".stayWindow").isVisible())
    await page.locator(".stayWindow").click();
  await page.locator(file ? "#onlineJoin" : ".seatName").waitFor();
  return page;
}
try {
  const host = await app(),
    guest = await app(standalone);
  assert.notEqual(new URL(host.url()).origin, new URL(guest.url()).origin);
  assert.equal(peers.size, 0);
  const refused = await host.evaluate(
    () =>
      new Promise((resolve) => {
        const ws = new WebSocket("ws://" + location.host + "/ws");
        const room = new URL(location.href).searchParams.get("room");
        ws.onopen = () =>
          ws.send(
            JSON.stringify({
              room,
              online: true,
              token: localStorage.getItem("opengame-" + room),
            }),
          );
        ws.onmessage = (event) => {
          resolve(!!JSON.parse(event.data).denied);
          ws.close();
        };
      }),
  );
  assert.equal(refused, true);
  await host.screenshot({ path: "test-results/online-lobby.png" });
  await click(host, "online");
  await host
    .locator(".onlineCode, .onlinePanel [data-do=online]")
    .first()
    .waitFor();
  assert.equal(
    await host.locator(".onlineCode").count(),
    1,
    await host.locator(".onlinePanel").innerText(),
  );
  const code = (await host.locator(".onlineCode").textContent()).replace(
    /\s/g,
    "",
  );
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
  await host.screenshot({ path: "test-results/online-code.png" });
  await click(host, "close");
  if (!standalone) await click(guest, "joinOnline");
  const form = guest.locator("#onlineJoin");
  const submit = async (value) => {
    await form.locator("[name=code]").fill(value);
    await form.locator("button.primary").click();
  };
  await form.locator("[name=player]").fill("River");
  await guest.screenshot({ path: "test-results/online-join.png" });
  await submit(code.slice(0, 5));
  await form
    .locator("[role=alert]")
    .filter({ hasText: "8-character" })
    .waitFor();
  await submit(code.slice(0, 7) + (code.endsWith("A") ? "B" : "A"));
  await form
    .locator("[role=alert]")
    .filter({ hasText: "Check the online code" })
    .waitFor();
  assert.equal(await host.locator(".seatName").count(), 1);
  await submit(code.toLowerCase().replace(/^(.{4})/, "$1-"));
  await guest.locator(".seatName").nth(1).waitFor();
  assert.equal(await guest.locator("[data-do=start]").count(), 0);
  await host.locator(".seatName").filter({ hasText: "River" }).waitFor();
  await click(host, "flip");
  await click(host, "start");
  const hand = await guest.locator(".hand").textContent();
  if (!live) {
    await guest.evaluate(() => window.dropConnection());
    await guest
      .locator(".network.offline, .network .offline")
      .waitFor({ state: "attached" });
    await guest.locator(".network .offline").waitFor({ state: "detached" });
    assert.equal(await guest.locator(".hand").textContent(), hand);
  }
  await guest.reload();
  if (await guest.locator(".stayWindow").isVisible())
    await guest.locator(".stayWindow").click();
  assert.equal(await guest.locator(".hand").textContent(), hand);
  assert.equal(await host.locator(".seatName").count(), 2);
  await click(host, "exit");
  await click(host, "lobby");
  await click(guest, "home");
  if (standalone) {
    await form.waitFor();
    assert.equal(await form.locator("[name=code]").inputValue(), "");
  } else {
    await guest.locator("[data-do=start]").waitFor();
    assert.equal(await guest.locator(".seatName").count(), 1);
  }
  await click(host, "online");
  await click(host, "offline");
  await host.locator("[data-do=joinOnline]").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Online code validation, separate apps, private hand recovery and return to local play passed",
    live ? "(live)" : "(local signalling)",
  );
} finally {
  await browser.close();
  servers.forEach((proc) => proc.kill());
}
