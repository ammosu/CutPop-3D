const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 880 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      process.argv[2] ||
        require("url").pathToFileURL(path.resolve("CutPop.html")).href,
    );
    const switchLang = () => p.click("#language");
    await switchLang();
    fs.mkdirSync("test-output", { recursive: true });
    await p.screenshot({ path: "test-output/editor-en.png" });
    assert.equal(await p.inputValue("#answer"), "Cool Cat");
    const zh = await p.evaluate(() =>
      [...document.querySelectorAll("body *:not(script,style,#language)")]
        .flatMap((e) =>
          [...e.childNodes]
            .filter((n) => n.nodeType === 3)
            .map((n) => n.data)
            .concat([e.title, e.getAttribute("aria-label")]),
        )
        .filter((t) => t && /[\u4e00-\u9fff]/.test(t)),
    );
    assert.deepEqual(zh, []);
    await p.fill("#question", "猜猜看？");
    await p.fill("#answer", "Cool Cat");
    await p.selectOption("#aspect", "3:1");
    const seek = await p.inputValue("#seek");
    await switchLang();
    assert.equal(await p.inputValue("#answer"), "Cool Cat");
    assert.equal(await p.inputValue("#question"), "猜猜看？");
    assert.equal(await p.inputValue("#aspect"), "3:1");
    assert.equal(await p.inputValue("#seek"), seek);
    await switchLang();
    await p.reload();
    assert.equal(await p.locator("html").getAttribute("lang"), "en");
    await p.click("#help");
    assert.match(await p.innerText("#message"), /Choose a sample/);
    await p.click("#close");
    for (let width of [320, 375, 768, 820, 1366]) {
      await p.setViewportSize({ width, height: 840 });
      for (let i = 0; i < 5; i++) {
        await p.locator("nav button").nth(i).click();
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow " + width + " tab " + i,
        );
        if (width === 375 && i === 0)
          await p.screenshot({
            path: "test-output/mobile-en.png",
            fullPage: true,
          });
      }
    }
    await p.click("#reset");
    await p
      .locator("#file")
      .setInputFiles([
        "test-output/editor-en.png",
        "test-output/mobile-en.png",
      ]);
    await p.waitForSelector("#current");
    await p.selectOption("#current", "1");
    await p.fill("#answer", "My answer");
    await switchLang();
    await switchLang();
    assert.equal(await p.inputValue("#current"), "1");
    assert.equal(await p.inputValue("#answer"), "My answer");
    assert.equal(await p.innerText("#save"), "Export ZIP");
    await p.click("#remove");
    await p.selectOption("#size", "360");
    await p.locator("nav button").nth(1).click();
    await p.selectOption("#grid", "16");
    const wait = p.waitForEvent("download");
    await p.click("#save");
    await (await wait).saveAs("test-output/english.mp4");
    assert.equal(await p.innerText("#title"), "Export complete");
    await p.click("#close");
    await switchLang();
    await p.click("#reset");
    assert.equal(await p.inputValue("#answer"), "墨鏡貓");
    assert.deepEqual(errors, []);
    console.log(
      "Bilingual UI, edits, persistence, layout, batch, export passed",
    );
  } finally {
    await b.close();
  }
})();
