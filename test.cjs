const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const fs = require("node:fs");
  fs.mkdirSync("test-output", { recursive: true });
  process.chdir("test-output");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await browser.newPage({ viewport: { width: 1280, height: 850 } });
    p.on("pageerror", (e) => console.error(e));
    await p.goto(require("url").pathToFileURL(__dirname + "/CutPop.html").href);
    await p.screenshot({ path: "desktop.png" });
    await p.setViewportSize({ width: 375, height: 800 });
    await p.screenshot({ path: "mobile.png", fullPage: true });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
    const click = (id) => p.locator("#" + id).click();
    async function save(name) {
      const wait = p.waitForEvent("download", { timeout: 900000 });
      await click("save");
      await p.waitForFunction(
        () => document.querySelector("#title").innerText !== "正在匯出",
        {},
        { timeout: 900000 },
      );
      console.log(await p.locator("#modal").innerText());
      if ((await p.locator("#title").textContent()) !== "影片已完成")
        throw Error("export failed");
      await (await wait).saveAs(name + (name === "batch" ? ".zip" : ".mp4"));
      await click("close");
    }
    await p.locator("nav button").nth(2).click();
    await p.check("#macro");
    await p.selectOption("#quality", "film");
    await p.selectOption("#rate", "0.25");
    await click("next");
    const t = Number(await p.inputValue("#seek"));
    await p.keyboard.press("Period");
    assert(Number(await p.inputValue("#seek")) > t);
    await p.keyboard.press("Comma");
    assert(Math.abs(Number(await p.inputValue("#seek")) - t) < 0.002);
    await click("reset");
    await p.selectOption("#size", "1080");
    await save("demo");
    await p.locator("#file").setInputFiles("desktop.png");
    await p.waitForFunction(
      () => document.querySelector("#current").options.length === 1,
    );
    await p.selectOption("#aspect", "1:1");
    await p.waitForSelector("#position", { state: "visible" });
    await p.fill("#answer", "測試圖片");
    await p.selectOption("#size", "360");
    await p.locator("nav button").nth(1).click();
    await p.selectOption("#grid", "64");
    await p.locator("nav button").nth(3).click();
    await p.locator("#volume").press("Home");
    await save("silent");
    await click("reset");
    await p.selectOption("#size", "720");
    await save("small");
    await click("play");
    await p.waitForTimeout(300);
    await click("play");
    await click("save");
    await click("close");
    await p.waitForSelector("#modal", { state: "hidden" });

    await p.selectOption("#size", "360");
    await p.locator("#file").setInputFiles(["desktop.png", "mobile.png"]);
    await p.waitForSelector("#current");
    await p.fill("#answer", "first");
    await p.selectOption("#current", "1");
    await p.fill("#answer", "second");
    await p.selectOption("#current", "0");
    assert.equal(await p.inputValue("#answer"), "first");
    await save("batch");
    await click("remove");
    assert.equal(await p.inputValue("#answer"), "second");
    console.log("passed");
  } finally {
    await browser.close();
  }
})();
