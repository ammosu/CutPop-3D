const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path"),
  fs = require("node:fs");
(async () => {
  for (let channel of ["msedge", "chrome"]) {
    let browser;
    try {
      browser = await chromium.launch({ channel, headless: true });
      const context = await browser.newContext({ offline: true });
      const p = await context.newPage();
      let requests = 0;
      p.on("request", (r) => {
        if (/^https?:/.test(r.url())) requests++;
      });
      p.on("pageerror", (e) => console.log(channel, e.message));
      await p.goto(
        require("node:url").pathToFileURL(
          path.resolve(process.argv[2] || "CutPop.html"),
        ).href,
      );
      await p.locator("nav button").nth(1).click();
      await p.selectOption("#grid", channel === "msedge" ? "32" : "64");
      await p.selectOption("#rate", "0.25");
      await p.selectOption("#size", "720");
      await p.click("#rewind");
      console.log(channel, browser.version(), new Date().toISOString());
      await p.waitForFunction(
        () => {
          let s = document.querySelector("#seek");
          return Math.abs(+s.value - +s.max) < 0.002;
        },
        null,
        { timeout: 152000 },
      );
      const wait = p
        .waitForEvent("download", { timeout: 60000 })
        .catch(() => null);
      await p.click("#save");
      await p.waitForFunction(
        () => document.querySelector("#title").textContent !== "正在匯出",
        null,
        { timeout: 60000 },
      );
      assert.equal(
        await p.locator("#title").textContent(),
        "影片已完成",
        await p.locator("#message").textContent(),
      );
      let d = await wait;
      assert(d);
      const file = channel + "-offline.mp4";
      await d.saveAs(file);
      assert.equal(requests, 0);
      console.log(
        channel,
        "passed",
        requests,
        "HTTP requests",
        fs.statSync(file).size,
        "bytes",
        new Date().toISOString(),
      );
    } catch (e) {
      console.error(channel, e.message);
      process.exitCode = 1;
    } finally {
      await browser?.close();
    }
  }
})();
