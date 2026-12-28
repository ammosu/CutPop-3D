const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url =
  process.argv[2] ||
  require("url").pathToFileURL(require("path").resolve("CutPop.html")).href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const ctx = await b.newContext();
    const errors = [];
    async function open() {
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(url);
      return p;
    }
    let p = await open();
    const tab = (i) => p.locator("nav button").nth(i).click();
    const state = () =>
      p.evaluate(() =>
        [
          ...document.querySelectorAll(
            "#settings input:not([type=file]):not(#answer),#settings select:not(#current),#rate,#mute",
          ),
        ].map((el) => [
          el.id,
          el.id === "mute"
            ? el.getAttribute("aria-pressed")
            : el.type === "checkbox"
              ? el.checked
              : el.tagName === "SELECT"
                ? el.selectedIndex
                : el.value,
        ]),
      );
    const defaults = await state();
    await p.fill("#question", "你猜得到嗎？");
    await p.selectOption("#aspect", "3:1");
    await p.locator("#position").press("End");
    await p.selectOption("#format", "landscape");
    await p.selectOption("#size", "1080");
    await p.selectOption("#rate", "0.5");
    await p.click("#mute");
    await tab(1);
    await p.check("#showBoard");
    await p.selectOption("#theme", { index: 2 });
    await p.selectOption("#counter", { index: 0 });
    await p.selectOption("#grid", "16");
    await tab(2);
    await p.check("#macro");
    await p.selectOption("#quality", "30");
    await tab(3);
    await p.selectOption("#sound", { index: 5 });
    await p.locator("#volume").press("Home");
    await tab(4);
    await p.selectOption("#material", "crystal");
    await p.locator("#bounce").press("Home");
    await p.uncheck("#bubbles");
    await p.click("#language");
    await p
      .locator("#file")
      .setInputFiles({
        name: "private-name.jpg",
        mimeType: "image/jpeg",
        buffer: require("fs").readFileSync("docs/cutpop-share.jpg"),
      });
    await p.waitForFunction(
      () => document.querySelector("#current").options.length === 1,
    );
    assert.equal(await p.inputValue("#aspect"), "3:1");
    assert.equal(await p.inputValue("#position"), "100");
    await p.fill("#answer", "private-answer");
    await p.selectOption("#size", "360");
    const wanted = await state();
    assert(
      !/private-|data:image/.test(
        await p.evaluate(() => JSON.stringify(localStorage)),
      ),
    );
    await p.close();
    p = await open();
    assert.deepEqual(await state(), wanted);
    assert.equal(await p.inputValue("#answer"), "Cool Cat");
    assert.equal(await p.locator("#screen").getAttribute("width"), "960");
    await p.click("#reset");
    await p.reload();
    assert.equal(await p.locator("html").getAttribute("lang"), "en");
    await p.click("#language");
    assert.deepEqual(await state(), defaults);
    await p.evaluate(() =>
      localStorage.setItem("cutpop.settings.v1", "bad json"),
    );
    await p.reload();
    assert.deepEqual(await state(), defaults);
    await p.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw Error("blocked");
        },
      }),
    );
    await p.reload();
    await p.selectOption("#format", "landscape");
    await p.click("#reset");
    assert.deepEqual(await state(), defaults);
    assert.deepEqual(errors, []);
    console.log("Reopen, reset, privacy, unavailable storage passed");
  } finally {
    await b.close();
  }
})();
