import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";

const server = spawn(process.env.WEB_HOST || "./target/debug/opengame", {
  env: { ...process.env, PORT: "0" },
});
const errors = [];
let browser;
try {
  const url = (await once(server.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  browser = process.argv.includes("--webkit")
    ? await webkit.launch()
    : await chromium.launch({
        channel: process.env.BROWSER_CHANNEL || "chrome",
      });
  async function seat(name) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    context.setDefaultTimeout(8000);
    context.on("weberror", (e) => errors.push(e.error().message));
    const page = await context.newPage();
    await page.goto(name ? url.split("#")[0] : url);
    if (name) {
      await page.fill("#join [name=player]", name);
      await page.click("#join button");
    }
    await page.locator(".seatName").first().waitFor();
    return page;
  }
  const host = await seat(),
    second = await seat("Lake"),
    third = await seat("Sky");
  const click = (id) => host.click('[data-do="' + id + '"]');
  async function start(id, title) {
    await host.fill("#search", title);
    await click("game-" + id);
    await host.waitForSelector(
      '[data-do="game-' + id + '"][aria-pressed=true]',
    );
    await click("start");
    await host.waitForSelector(".table");
  }
  async function end() {
    await click("exit");
    await click("lobby");
    await host.waitForSelector("#search");
  }
  await start("undercover", "Undercover");
  const reveal = host.getByText("Reveal privately", { exact: true });
  await reveal.click();
  await host.getByText("Hide & ready").waitFor();
  await end();
  await click("start");
  await host.waitForSelector(".table");
  if (!(await reveal.isVisible()))
    errors.push("Next Undercover word was visible on deal");
  await end();

  await start("drawguess", "Draw & Guess");
  await third.fill("#answer", "unfinished");
  await host.click("#ink");
  await third.waitForSelector("#art polyline", { state: "attached" });
  assert.equal(
    await third.locator("#art polyline").evaluate((el) => el.points.length),
    2,
  );
  assert.equal(await third.inputValue("#answer"), "unfinished");
  await host.getByRole("button", { name: "Skip", exact: true }).click();
  await third.getByText("Lake is drawing").waitFor();
  if (await third.inputValue("#answer"))
    errors.push("Guess carried over into a different drawing");
  await end();

  async function moves(sequence) {
    for (const [i, [from, to]] of sequence.entries()) {
      const page = i % 2 ? second : host;
      await page.getByText("Your turn", { exact: true }).waitFor();
      const squares = page.locator(".square");
      await squares.nth(from).click();
      await squares.nth(to).click();
    }
  }
  await start("chess", "Chess");
  await moves([
    [48, 32],
    [15, 31],
    [32, 24],
    [31, 39],
    [24, 16],
    [39, 47],
    [16, 9],
    [47, 54],
  ]);
  await host.getByText("Your turn", { exact: true }).waitFor();
  await host.selectOption("#promote", "n");
  await moves([[9, 0]]);
  await second.getByText("Your turn", { exact: true }).waitFor();
  const piece = await second
    .locator(".square")
    .first()
    .getAttribute("aria-label");
  if (!piece.endsWith(" N")) errors.push("Knight promotion produced " + piece);
  await end();

  await start("checkers", "Checkers");
  await moves([
    [40, 33],
    [17, 24],
    [44, 35],
    [19, 26],
    [33, 19],
    [12, 26],
  ]);
  await second.waitForSelector('[aria-label="Row 4, column 3 m"]');
  const landing = second.locator(".square").nth(44);
  if (!(await landing.evaluate((el) => el.classList.contains("legal"))))
    errors.push("Missing second jump after forced capture");
  else {
    await landing.click();
    await host.getByText("Your turn", { exact: true }).waitFor();
  }
  await end();

  await start("sudoku", "Sudoku");
  const cells = host.locator(".sudoku .square");
  const values = await cells.allTextContents();
  // Repeat a given digit in the same row to guarantee three mistakes.
  const wrong = values.findIndex(
    (v, i) => !v && values.slice(i - (i % 9), i - (i % 9) + 9).some(Boolean),
  );
  assert(wrong >= 0);
  const row = wrong - (wrong % 9);
  const digit = values.slice(row, row + 9).find(Boolean);
  await cells.nth(wrong).click();
  for (let lives = 2; lives >= 0; lives--) {
    await host.getByRole("button", { name: digit, exact: true }).click();
    await host
      .getByText(new RegExp(lives + " lives|Out this round"))
      .first()
      .waitFor();
  }
  if (
    (await host.locator(".sudoku .square:enabled").count()) ||
    (await host.getByRole("button", { name: "Hint" }).isEnabled())
  )
    errors.push("Eliminated Sudoku player still offered moves");
  await end();

  // Opening the same seat in a second tab must keep the saved token.
  const replacement = await third.context().newPage();
  await replacement.goto(third.url());
  await third.getByText("Seat open in another tab").waitFor();
  await replacement.locator(".seatName").nth(2).waitFor();
  await click("kick-2");
  await click("remove-2");
  await replacement.locator(".seatName").first().waitFor({ state: "detached" });
  if (!(await replacement.locator("#join").isVisible()))
    errors.push(
      "Removed player saw " +
        (await replacement.locator("#app h2").textContent()),
    );
  else {
    await replacement
      .getByText("The host removed you from the room.")
      .waitFor();
    await replacement.fill("#join [name=player]", "Sky");
    await replacement.click("#join button");
    await replacement.locator(".seatName").nth(2).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Private redeal, chess promotion, double jump, Sudoku elimination and seat recovery passed",
  );
} finally {
  await browser?.close();
  server.kill();
}
