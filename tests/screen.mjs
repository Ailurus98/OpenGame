import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const proc = spawn(process.env.WEB_HOST || "./target/debug/opengame", [], {
  env: { ...process.env, PORT: "0" },
});
try {
  const url = (await once(proc.stdout, "data"))[0]
    .toString()
    .split("window: ")[1]
    .trim();
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(
      engine === chromium ? { channel: "chrome" } : {},
    );
    try {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      p.setDefaultTimeout(4200);
      await p.goto(url);
      await p.waitForSelector("#search");
      assert.equal(await p.locator("#screenPrompt[open]").count(), 0);
      const covers = await p.locator(".pick .poster").evaluateAll(nodes =>
        nodes.map(node => node.innerHTML));
      assert.equal(covers.length, 48);
      assert.equal(new Set(covers).size, covers.length);
      await p.setViewportSize({ width: 1200, height: 820 });
      await p.reload();
      await p.waitForSelector("#screenPrompt[open]");
      await p.screenshot({
        path: "test-results/fullscreen-" + engine.name() + ".png",
      });
      if (await p.locator(".enterScreen").count()) {
        await p.click(".enterScreen");
        await p.waitForFunction(
          () => document.fullscreenElement || document.webkitFullscreenElement,
        );
        await p.click(".displayMode");
        await p.waitForFunction(
          () =>
            !document.fullscreenElement && !document.webkitFullscreenElement,
        );
        console.log(engine.name(), "enter, exit passed");
      }
      await p.reload();
      await p.click(".stayWindow");
      await p.fill("#search", "Chess");
      await p.addInitScript(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: true });
        Element.prototype.requestFullscreen = async () => {
          throw new Error("blocked");
        };
      });
      await p.reload();
      await p.click(".enterScreen");
      await p.getByText(/Fullscreen unavailable/).waitFor();
      await p.fill("#search", "Chess");
      assert.equal(await p.locator("dialog[open]").count(), 0);
      const q = await browser.newPage();
      await q.addInitScript(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: false });
        Element.prototype.webkitRequestFullscreen = undefined;
      });
      await q.goto(url);
      await q.click(".stayWindow");
      assert.equal(await q.locator(".enterScreen").count(), 0);
      await q.fill("#search", "Chess");
      console.log(
        engine.name(),
        "prompt on reload, decline, blocked and unsupported passed",
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  proc.kill();
}
