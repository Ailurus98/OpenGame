import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
const server = spawn(process.env.WEB_HOST || "./target/debug/opengame", {
  env: { ...process.env, PORT: "0" },
});
server.stderr.pipe(process.stderr);
fs.mkdirSync("test-results", { recursive: true });
const errors = [];
let browser;
try {
  const url = (await once(server.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
  const seats = [];
  async function join(link) {
    const p = await browser.newPage({
      viewport: seats.length
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
    });
    p.on("pageerror", (e) => errors.push(String(e)));
    p.setDefaultTimeout(15000);
    await p.goto(link);
    if (await p.locator(".stayWindow").isVisible())
      await p.locator(".stayWindow").click();
    if (seats.length) {
      await p.locator("input[name=player]").fill("Guest " + seats.length);
      await p.locator("#join button").click();
    }
    await p.locator(".seatName").first().waitFor();
    seats.push(p);
    return p;
  }
  const host = await join(url);
  const click = (id, p = host) =>
    p
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const shot = async (name, p = host) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path:
        "test-results/" +
        (process.argv.includes("--webkit") ? "webkit-" : "") +
        name +
        ".png",
    });
  };

  await host.setViewportSize({ width: 390, height: 844 });

  await click("invite");
  const invite = await host.locator("input[readonly]").inputValue();
  await click("close");
  for (let j = 1; j < 4; j++) await join(invite);
  await host.fill("#search", "Mafia");
  await click("game-mafia");
  await host.waitForSelector('[data-do="game-mafia"][aria-pressed=true]');
  assert.equal(await host.locator('[data-do="bot"]').count(), 0);
  await click("start");
  const press = (p, label) =>
    p.getByRole("button", { name: label, exact: true }).click();
  await press(host, "Deal private roles");
  const roles = [];
  for (const p of seats) {
    await p.locator(".privateRole summary").click();
    roles.push(await p.locator(".privateRole h3").innerText());
    await p.locator(".privateRole summary").click();
  }
  assert.equal(new Set(roles).size, 4);
  await host.selectOption("#duration", "10");
  await press(host, "Start night");
  await seats[2].getByText("Night · Running").waitFor();
  await shot("mafia-night", seats[2]);
  await press(host, "Pause");
  await seats[1].getByText("Night · Paused").waitFor();
  await press(host, "Resume");
  await seats[1].getByText("Night · Time’s up").waitFor();
  await press(host, "Open voting");
  await seats[2].selectOption("#nominee", "1");
  await seats[0].selectOption("#nominee", "1");
  await press(host, "Lock vote");
  await seats[2].getByText("1 / 4 ballots received").waitFor();
  assert.equal(await seats[2].inputValue("#nominee"), "1");
  await shot("mafia-voting", seats[2]);
  await seats[1].selectOption("#nominee", "0");
  await press(seats[1], "Lock vote");
  await press(seats[2], "Lock vote");
  await press(seats[3], "Lock vote");
  await host.getByText("Guest 1 leads").waitFor();
  await host.getByText("End game", { exact: true }).click();
  await press(host, "End and reveal roles");
  await seats[3].getByText("Roles revealed").waitFor();
  console.log("Private roles, shared clock expiry, voting and results passed");
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser?.close();
  server.kill();
}
