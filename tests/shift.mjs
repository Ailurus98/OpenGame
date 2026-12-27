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
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.setDefaultTimeout(8000);
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .first()
      .click();
  const shot = (k) =>
    p.screenshot({ path: "test-results/shift-" + k + ".png", fullPage: true });
  await p.goto(url);
  if (await p.locator(".stayWindow").isVisible())
    await p.click(".stayWindow");
  await p.fill("#search", "UNO");
  await click("flip");
  await click("bot");
  await p.locator(".seatName").nth(1).waitFor();
  await shot("lobby");
  for (const mode of ["classic", "eclipse", "overdrive"]) {
    await click("mode-" + mode);
    await p.waitForSelector('[data-do="mode-' + mode + '"].picked');
    await click("start");
    await p.waitForSelector(".shift." + mode);
    assert.equal(await p.locator(".play").count(), 7);
    await shot(mode);
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (mode === "eclipse") {
      await click("peek");
      assert.equal(await p.locator("dialog .fxCard").count(), 7);
      await p.keyboard.press("Escape");
    }
    for (let j = 0; j < 400; j++) {
      await p.waitForSelector(
        '.play:enabled,[data-do="draw"]:enabled,[data-do="pass"],[data-do="start"]',
      );
      if (await p.locator('[data-do="start"]').count()) {
        console.log(mode, "completed", j);
        break;
      }
      if (await p.locator('[data-do="announce"]').count())
        await click("announce");
      const before = await p.locator(".shift").textContent();
      if (await p.locator(".play:enabled").count()) {
        await p.locator(".play:enabled").first().click();
        if (await p.locator("dialog[open] .wildPick").count())
          await p.locator(".wildPick button").first().click();
      } else await click("draw");
      await p.waitForFunction(
        (v) => document.querySelector(".shift")?.textContent !== v,
        before,
      );
    }
    await click("lobby");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  host.kill();
}
