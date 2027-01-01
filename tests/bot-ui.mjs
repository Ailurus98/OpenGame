import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
const catalog = JSON.parse(fs.readFileSync("catalog.json", "utf8"));
const proc = spawn(process.env.WEB_HOST || "./target/debug/opengame", [], {
  env: { ...process.env, PORT: "0" },
});
proc.stderr.pipe(process.stderr);
let browser;
try {
  const url = (await once(proc.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(5200);
  await page.goto(url);
  if (await page.locator(".stayWindow").isVisible())
    await page.locator(".stayWindow").click();
  const click = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const shot = (name) =>
    page.screenshot({ path: "test-results/" + name + ".png", fullPage: true });
  for (const { id, title, min } of catalog) {
    if (id === "mafia") continue;
    const key = ["word", "flip"].includes(id) ? id : "game-" + id;
    await page.fill("#search", title);
    await click(key);
    await page.locator('[data-do="' + key + '"][aria-pressed=true]').waitFor();
    for (let i = 1; i < Math.max(2, min); i++) {
      await click("bot");
      await page.locator(".seatName").nth(i).waitFor();
    }
    await click("start");
    await page.locator(".stage,.hcBoard").waitFor();
    if (id === "mahjong-sichuan") {
      await page.locator(".selectcard").first().click();
      const selected = await page.locator(".selectcard.chosen").textContent();
      for (const mode of ["Rank", "Suit", "Dealt"]) {
        await page.getByRole("button", { name: mode, exact: true }).click();
        assert.equal(
          await page.locator(".selectcard.chosen").textContent(),
          selected,
        );
      }
      await page.getByRole("button", { name: "Clear", exact: true }).click();
      assert.equal(await page.locator(".selectcard.chosen").count(), 0);
    }
    if (await page.evaluate(() => document.body.scrollWidth > innerWidth + 2))
      errors.push(id + " overflow");
    if (
      [
        "chess",
        "texas",
        "merge",
        "superludo",
        "teamchess",
        "sudoku",
        "quiz",
        "liarsdice",
        "mahjong-sichuan",
        "word",
        "flip",
      ].includes(id)
    )
      await shot("v6-" + id);
    if (id === "city") {
      await page.locator(".district").nth(1).click();
      await page.locator(".harbor strong").getByText("Lisbon").waitFor();
      await shot("city-mobile");
      await page.getByText("Back to board", { exact: true }).click();
      await page.setViewportSize({ width: 1280, height: 900 });
      await shot("city-desktop");
      await page.getByText("Roll dice", { exact: true }).click();
      await page.waitForTimeout(250);
      if (
        await page
          .getByRole("button", {
            name: "Auction",
            exact: true,
            disabled: false,
          })
          .count()
      )
        await page.getByText("Auction", { exact: true }).click();
      if (
        await page
          .getByRole("button", { name: "Fold", exact: true, disabled: false })
          .count()
      )
        await page.getByText("Fold", { exact: true }).click();
      await page.waitForTimeout(1600);
      await shot("city-turn");
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (id === "teamchess") {
      assert(
        await page
          .locator(".quadBoard")
          .evaluate(
            (b) =>
              b.scrollWidth <= b.clientWidth + 1 &&
              b.scrollHeight <= b.clientHeight + 1,
          ),
      );
      assert.equal(await page.locator(".quadCell .man").count(), 64);
      await page.locator(".quadCell:enabled").first().click();
      await page.locator(".quadCell.target").first().click();
      await page.locator(".quadCell.moved").first().waitFor();
      await page
        .getByRole("heading", { name: "Your turn", exact: true })
        .waitFor({ timeout: 16000 });
      await shot("teams-next");
    }
    if (id === "superludo") {
      assert(
        await page
          .locator(".lPawn")
          .first()
          .evaluate((b) => Math.abs(b.offsetHeight - b.offsetWidth) <= 1),
      );
      for (let k = 0; k < 60; k++) {
        await page
          .locator(".lControls button:enabled")
          .first()
          .waitFor({ timeout: 30000 });
        if (await page.locator(".lPawn.canMove").count()) break;
        await page.getByRole("button", { name: "Roll die" }).click();
        await page.waitForTimeout(130);
      }
      await page.locator(".lPawn.canMove").first().click();
      await page.waitForTimeout(250);
      await shot("ludo-next");
    }
    if (["signal100", "lasttrain", "pulsegrid"].includes(id)) {
      await shot(id);
      for (let i = 0; i < 6; i++) {
        await page.locator(".roomPlay .rpRow button").first().click();
        await page
          .locator(".roomPlay")
          .getByRole("heading", {
            name:
              i === 5
                ? /Grid (restored|offline)|Top score/
                : new RegExp("Round " + (i + 2) + " / 6"),
          })
          .waitFor();
      }
    }
    console.log(id, "started");
    await click("exit");
    if (await page.locator("dialog[open]").count()) await click("lobby");
    await page.locator("#search").waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  proc.kill();
}
