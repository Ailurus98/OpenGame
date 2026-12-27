import { chromium, webkit } from "playwright";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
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
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    fs.mkdirSync("test-results", { recursive: true });
    await p.screenshot({
      path:
        "test-results/" +
        (process.argv.includes("--webkit") ? "wk-" : "") +
        name +
        ".png",
      fullPage: true,
    });
  };
  const act = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(url);
  if (await p.locator(".stayWindow").isVisible())
    await p.locator(".stayWindow").click();
  await p.fill("#search", "Monopoly");
  await click("game-city");
  await click("bot");
  await click("start");
  await p.locator(".hcBoard").waitFor();
  await shot("harbor");
  const cities = JSON.parse(fs.readFileSync("rules/places.json", "utf8"));
  for (const { name, area } of cities.filter(
    (_, i) => ![0, 3, 9, 17, 24].includes(i),
  )) {
    await act("Inspect " + name);
    assert.equal(await p.locator(".hcDecision strong").textContent(), name);
    assert(
      (await p.locator(".hcDecision small").first().textContent()).includes(
        area,
      ),
    );
    if (name === "Mumbai") await shot("world-mumbai");
    await act("Back to board");
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("harbor-phone");
  await act("Activity");
  await p.locator(".hcGraph").waitFor();
  await act("Portfolio");
  await act("Inspect Lisbon");
  await shot("harbor-deed");
  await act("Back to board");
  await act("16 rounds");
  await p.locator(".hcLength .on").getByText("16 rounds").waitFor();
  await act("Roll dice");
  await p.waitForTimeout(700);
  await shot("harbor-roll");
  if (process.argv.includes("--match")) {
    const end = p.getByRole("button", { name: "Play again", exact: true });
    const counts = {};
    for (let i = 0; i < 600; i++) {
      if (await end.count()) break;
      const options = p.locator(".hcActions button:enabled");
      const labels = await options.allInnerTexts();
      const idx =
        labels.includes("Auction") &&
        Number(
          (await p.locator(".hcSeat strong").first().innerText()).replaceAll(
            ",",
            "",
          ),
        ) < 350
          ? labels.indexOf("Auction")
          : labels.findIndex((l) =>
              ["Fold", "Confirm exit", "Decline"].includes(l),
            );
      const candidate = options.nth(Math.max(0, idx));
      if (i % 40 === 0)
        console.log(i, await p.locator(".hcDecision").innerText());
      if (!(await candidate.count())) {
        await p.waitForTimeout(130);
        continue;
      }
      const label = await candidate.innerText();
      counts[label] = (counts[label] || 0) + 1;
      await candidate.click();
      await p.waitForTimeout(175);
    }
    console.log(counts);
    await end.waitFor();
    await shot("harbor-results");
    await end.click();
    await p.locator(".hcLength").waitFor();
    console.log("Harbor City completed and replayed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  proc.kill();
}
