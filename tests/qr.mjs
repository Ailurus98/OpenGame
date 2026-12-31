import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const catalog = JSON.parse(readFileSync("catalog.json", "utf8"));
const server = spawn(process.env.WEB_HOST || "./target/debug/opengame", {
  env: { ...process.env, PORT: "0" },
});
let browser;
try {
  const url = (await once(server.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  browser = await chromium.launch({ channel: "chrome" });
  const host = await browser.newPage();
  host.setDefaultTimeout(8000);
  await host.goto(url);
  await host.locator(".stayWindow").click();
  const action = (key) => host.locator('[data-do="' + key + '"]').first();
  const codes = new Set();
  let first;
  for (const { id } of catalog) {
    const key = ["word", "flip"].includes(id) ? id : "game-" + id;
    await action(key).click();
    await host.locator('[data-do="' + key + '"][aria-pressed=true]').waitFor();
    await action("invite").click();
    const link = new URL(await host.locator("input[readonly]").inputValue());
    assert.equal(link.pathname, "/play/" + id + ".html");
    assert.equal(link.hash, "");
    assert.equal(link.search, new URL(url).search);
    const svg = await host
      .locator("dialog .qr svg")
      .evaluate((n) => n.outerHTML);
    assert(!codes.has(svg));
    codes.add(svg);
    if (!first) {
      first = link.href;
      mkdirSync("test-results", { recursive: true });
      const download = host.waitForEvent("download");
      await action("saveQR").click();
      await (await download).saveAs("test-results/invite-qr.png");
      console.log(first);
    }
    await action("close").click();
  }
  const guest = await browser.newPage();
  await guest.goto(first);
  await guest.getByText(/host changed games/i).waitFor({ timeout: 6000 });
  assert.equal(await host.locator(".seatName").count(), 1);
  console.log(codes.size, "unique game QRs, stale link rejected");
} finally {
  await browser?.close();
  server.kill();
}
