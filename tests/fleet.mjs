import { chromium, webkit } from "playwright";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const host = spawn(process.env.WEB_HOST || "./target/debug/opengame", [], {
  env: { ...process.env, PORT: "0" },
});
let browser;
try {
  const url = (await once(host.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  const wk = process.argv.includes("--webkit");
  browser = wk
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .first()
      .click();
  const press = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = (k) =>
    p.screenshot({
      path: "test-results/" + (wk ? "wk-" : "") + "fleet-" + k + ".png",
      fullPage: true,
    });
  await p.goto(url);
  if (await p.locator(".stayWindow").isVisible())
    await p.click(".stayWindow");
  await p.fill("#search", "24 Game");
  assert.equal(await p.locator(".pick").count(), 0);
  await p.fill("#search", "Battleship");
  await click("game-fleet");
  await p.waitForSelector('[data-do="game-fleet"][aria-pressed=true]');
  await click("bot");
  await p.locator(".seatName").nth(1).waitFor();
  await click("start");
  await p.waitForSelector(".navChart");
  assert.equal(await p.locator(".navTile").count(), 144);
  assert.equal(await p.locator(".vessel").count(), 7);
  await shot("deploy");
  await press("Shuffle");
  await p.waitForTimeout(350);
  await press("Patrol · 2 sections");
  await press("Place L12");
  assert(await p.locator(".navConfirm").isDisabled());
  await press("Cancel");
  const legal = await p.locator(".vessel.marked").evaluate((e) => {
    const css = getComputedStyle(e);
    return (
      "ABCDEFGHIJKL"[Number(css.gridRowStart) - 2] +
      (Number(css.gridColumnStart) - 1)
    );
  });
  await p.locator('.navTile[aria-label="Place ' + legal + '"]').click();
  await p.locator(".navConfirm").click();
  await p.getByText("Lock fleet", { exact: true }).waitFor();
  await press("Zoom +");
  await press("Fit chart");
  await press("Lock fleet");
  await press("Sonar · 2");
  await press("Sonar center C4");
  await p.locator(".navConfirm").click();
  await p.waitForSelector(".navTile:enabled");
  await press("Target F7");
  await shot("aim");
  await press("Fire F7");
  await p.waitForSelector(".navTile.recent");
  await press("My fleet");
  await p.setViewportSize({ width: 1400, height: 980 });
  await shot("home");
  assert(
    await p.evaluate(
      () =>
        document.querySelector(".navActions").getBoundingClientRect().bottom <=
        document.querySelector(".navNote").getBoundingClientRect().top,
    ),
  );
  assert.equal(await p.locator(".vessel").count(), 7);
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log("Fleet browser passed");
} finally {
  await browser?.close();
  host.kill();
}
