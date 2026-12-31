import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { once } from "node:events";
import assert from "node:assert/strict";
mkdirSync("test-results", { recursive: true });
const server = spawn(process.env.WEB_HOST || "./target/debug/opengame", {
  env: { ...process.env, PORT: "0" },
});
const errors = [];
let browser;
try {
  const [line] = await once(server.stdout, "data");
  const url = line.toString().split("window: ")[1].trim();
  const room = new URL(url).searchParams.get("room");
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({
        channel: process.env.BROWSER_CHANNEL || "chrome",
        headless: true,
      });
  const pages = [];
  const allowed = [new URL(url).origin];
  async function session(link, w, h) {
    const context = await browser.newContext({
      viewport: { width: w, height: h },
    });
    const p = await context.newPage();
    p.setDefaultTimeout(6000);
    pages.push(p);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await context.route("**/*", (r) => {
      if (allowed.includes(new URL(r.request().url()).origin))
        return r.continue();
      errors.push(r.request().url());
      return r.abort();
    });
    await p.goto(link);
    if (await p.locator(".stayWindow").isVisible())
      await p.locator(".stayWindow").click();
    return p;
  }
  const action = (p, k) => p.locator('[data-do="' + k + '"]');
  const click = (p, k) => action(p, k).first().click();
  const shot = (p, file) =>
    p.screenshot({
      path: "test-results/" + file + ".png",
      fullPage: true,
      animations: "disabled",
    });
  const host = await session(url, 1440, 900);
  await host.locator(".seatName").waitFor();
  await host.evaluate(() => document.fonts.ready);
  await shot(host, "desktop");
  await host.setViewportSize({ width: 390, height: 844 });
  await shot(host, "phone");
  await host.setViewportSize({ width: 1200, height: 820 });
  await click(host, "edit");
  await host.locator("#rename input").fill("Ari");
  await host.locator("#rename button").click();
  await click(host, "invite");
  await shot(host, "invite");
  const invite = await host.locator("input[readonly]").inputValue();
  assert.equal(new URL(invite).searchParams.get("room"), room);
  assert(!/localhost|127\.0\.0\.1/.test(invite));
  allowed.push(new URL(invite).origin);
  await click(host, "close");
  for (const n of ["Bo", "Chen", "Drew"]) {
    const guest = await session(invite, 390, 844);
    assert.equal(await guest.locator("#join, #search, .pick").count(), 0);
    await click(guest, "edit");
    await guest.locator("#rename input").fill(n);
    await guest.locator("#rename button").click();
    await guest.locator(".seatName").first().waitFor();
  }
  assert.equal(await host.locator(".seatName").count(), 4);
  console.log("4 independent seats on loopback + LAN");
  await click(host, "start");
  const words = [];
  for (const p of pages) {
    await click(p, "reveal");
    words.push(await p.locator(".secret strong").textContent());
    await click(p, "ready");
  }
  const spy = words.indexOf("Impostor");
  assert.equal(words.filter((w) => w === "Impostor").length, 1);
  assert.equal(new Set(words).size, 2);
  await pages[1].reload();
  if (await pages[1].locator(".stayWindow").isVisible())
    await pages[1].locator(".stayWindow").click();
  for (const p of pages) await click(p, "clue");
  for (const [i, p] of pages.entries())
    await click(p, "vote-" + (i === spy ? (i + 1) % 4 : spy));
  for (const p of pages) await p.getByText("Impostor caught!").waitFor();
  console.log("Secret Word reveal, refresh, clues and vote passed");
  await click(host, "start");
  await action(host, "reveal").waitFor();
  await click(host, "exit");
  await click(host, "lobby");
  await click(host, "flip");
  await click(host, "start");
  for (const p of pages) await p.locator(".hand").waitFor();
  await shot(host, "cards");
  const hand = await pages[2].locator(".hand").textContent();
  const profile = pages[2].context();
  const reopened = await profile.newPage();
  await pages[2].close();
  pages[2] = reopened;
  reopened.setDefaultTimeout(6000);
  await reopened.goto(new URL("/play/flip.html?room=" + room, invite).href);
  if (await reopened.locator(".stayWindow").isVisible())
    await reopened.locator(".stayWindow").click();
  assert.equal(await pages[2].locator(".hand").textContent(), hand);
  async function finish(ps) {
    const turns = ps.map((p) =>
      p
        .locator(
          '.play:enabled,.shift:not(:has(.play:enabled)) [data-do="draw"]:enabled,[data-do="start"]',
        )
        .first(),
    );
    for (let n = 0; n < 1000; n++) {
      const i = await Promise.race(
        turns.map(async (t, i) => {
          await t.waitFor();
          return i;
        }),
      );
      const t = turns[i];
      if ((await t.getAttribute("data-do")) === "start") return n;
      const before = await ps[i].locator(".hand").textContent();
      if (await ps[i].locator('[data-do="announce"]').count())
        await click(ps[i], "announce");
      await t.click();
      if (await ps[i].locator("dialog[open] .wildPick").count())
        await ps[i].locator(".wildPick button").first().click();
      await ps[i].waitForFunction(
        (v) => document.querySelector(".hand")?.textContent !== v,
        before,
      );
    }
    throw Error("No winner");
  }
  console.log("Card winner after", await finish(pages), "human moves");
  await click(host, "lobby");
  await click(host, "word");
  for (const p of pages) {
    await p
      .locator(
        p === host
          ? ".peach[aria-pressed=true]"
          : 'html[data-game="word"] .seatName',
      )
      .first()
      .waitFor();
    assert.deepEqual(
      (await p.locator(".seatName").allTextContents()).map((s) =>
        s.replace("(you)", "").trim(),
      ),
      ["Ari", "Bo", "Chen", "Drew"],
    );
    assert.equal(new URL(p.url()).searchParams.get("room"), room);
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  console.log("Same room, names and seats");
  for (let i = 3; i >= 1; i--) {
    await click(host, "kick-" + i);
    await click(host, "remove-" + i);
  }
  await click(host, "flip");
  await click(host, "bot");
  await click(host, "start");
  await host.locator(".hand").waitFor();
  console.log("Bot game finished after", await finish([host]), "human moves");
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(errors);
  throw e;
} finally {
  await browser?.close();
  server.kill();
}
