import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
const catalog = JSON.parse(fs.readFileSync("catalog.json", "utf8"));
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
  await shot("library");
  await host.setViewportSize({ width: 390, height: 844 });
  await shot("library-mobile");
  await host.setViewportSize({ width: 1250, height: 815 });
  await click("invite");
  const invite = await host.locator("input[readonly]").inputValue();
  await click("close");
  for (const { id, title, min } of catalog
    .slice(2)
    .sort((a, b) => a.min - b.min)) {
    while (seats.length < min) await join(invite);
    await host.locator("#search").fill(title);
    await click("game-" + id);
    await host
      .locator('[data-do="game-' + id + '"][aria-pressed=true]')
      .waitFor();
    await click("start");
    await host.locator(".table").waitFor();
    for (const p of [host, seats.at(-1)]) {
      await p.locator(".table").waitFor();
      const info = await p.evaluate(() => [
        document.body.scrollWidth,
        innerWidth,
        document.querySelector(".table").innerText,
      ]);
      if (info[0] > info[1] + 2) errors.push(id + " width " + info.slice(0, 2));
      if (info[2].includes("undefined") || info[2].includes("[object Object]"))
        errors.push(id + " bad text " + info[2].slice(0, 85));
    }
    if (
      [
        "chess",
        "pool",
        "mahjong-sichuan",
        "snakebattle",
        "werewolf",
        "quiz",
        "tictactoe",
      ].includes(id)
    )
      await shot(id);
    if (["pool", "snooker"].includes(id)) {
      await host.getByRole("button", { name: "Place", exact: true }).click();
      await host.getByRole("button", { name: "Shoot", exact: true }).click();
      await host.locator(".replaying").waitFor({ timeout: 20000 });
      await host.locator(".replaying").waitFor({ state: "detached" });
      await shot(id + "-shot");
    }
    if (id === "chess") {
      await host.locator(".square").nth(52).click();
      await host.locator(".square").nth(36).click();
      await seats[1].getByText("Your turn", { exact: true }).waitFor();
      await shot("chess-mobile", seats[1]);
    }
    if (id === "tictactoe") {
      for (const [j, k] of [0, 3, 1, 4, 2].entries()) {
        const p = seats[j % 2];
        await p.locator(".square").nth(k).click();
      }
      await host.getByText("Player 1 wins!").waitFor();
      await host.getByText("Change game").click();
    } else {
      await click("exit");
      if (await host.locator("dialog[open]").count()) await click("lobby");
    }
    await host.locator("#search").waitFor();
    console.log(id, "OK");
  }
  await host.locator("#search").fill("Chess");
  await click("game-chess");
  await host.locator("[data-do=game-chess][aria-pressed=true]").waitFor();
  await click("start");
  await seats.at(-1).getByText("You’re sitting this one out").waitFor();
  await click("exit");
  await click("lobby");
  assert.equal(await host.locator(".seatName").count(), 6);
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser?.close();
  server.kill();
}
