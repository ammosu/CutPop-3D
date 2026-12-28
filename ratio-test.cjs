const { chromium } = require("playwright-core");
const { unzipSync } = require("fflate");
const fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1350, height: 900 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      process.argv[2] ||
        require("node:url").pathToFileURL(path.resolve("CutPop.html")).href,
    );
    fs.mkdirSync("test-output", { recursive: true });
    const data = await p.evaluate(() =>
      [
        [1200, 400],
        [540, 960],
        [1024, 768],
      ].map(([w, h]) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#8454ea";
        ctx.fillRect(0, 0, w, h);
        const d = Math.min(w, h);
        ctx.drawImage(
          document.querySelector("#examples canvas"),
          (w - d) / 2,
          (h - d) / 2,
          d,
          d,
        );
        ctx.fillStyle = "#fee594";
        for (let k of [0, 1]) ctx.fillRect(k * (w - 35), 0, 35, h);
        return c.toDataURL().split(",")[1];
      }),
    );
    await p
      .locator("#file")
      .setInputFiles(
        data.map((s, i) => ({
          name: "ratio-" + i + ".png",
          mimeType: "image/png",
          buffer: Buffer.from(s, "base64"),
        })),
      );
    await p.waitForSelector("#current");
    const frame = async (t, name) => {
      await p.evaluate((v) => {
        const e = document.getElementById("seek");
        e.value = v === "end" ? e.max : v;
        e.dispatchEvent(new Event("input"));
      }, t);
      await p
        .locator("#screen")
        .screenshot({ path: "test-output/" + name + ".png" });
    };
    for (let i = 0; i < 3; i++) {
      await p.selectOption("#current", String(i));
      assert.equal(await p.inputValue("#aspect"), "auto");
      await p.fill("#answer", "墨鏡貓");
      if (i === 2) {
        await p.selectOption("#aspect", "16:9");
        await p.locator("#position").press("End");
      }
      await frame(8, "mid" + i);
      await frame("end", "last" + i);
    }
    await p.selectOption("#current", "0");
    for (const ratio of [
      "1:1",
      "4:3",
      "16:9",
      "2:1",
      "3:1",
      "3:4",
      "9:16",
      "auto",
    ]) {
      await p.selectOption("#aspect", ratio);
      assert.equal(await p.inputValue("#aspect"), ratio);
    }
    await p.selectOption("#current", "2");
    assert.equal(await p.inputValue("#aspect"), "16:9");
    assert.equal(await p.inputValue("#position"), "100");
    await p.selectOption("#current", "0");
    await p.locator("nav button").nth(2).click();
    await p.locator("#height").press("Home");
    assert.equal(await p.inputValue("#height"), "12");
    await frame(5, "thin");
    await p.selectOption("#quality", "30");
    await p.selectOption("#size", "360");
    await p.locator("nav button").nth(1).click();
    await p.selectOption("#grid", "16");
    const wait = p.waitForEvent("download", { timeout: 150000 });
    await p.click("#save");
    const zip = unzipSync(fs.readFileSync(await (await wait).path()));
    assert.equal(Object.keys(zip).length, 3);
    for (let [name, buf] of Object.entries(zip))
      fs.writeFileSync("test-output/ratio-" + name, buf);
    assert.deepEqual(errors, []);
    console.log(
      "All 8 settings, original landscape and portrait, crop memory, thin slices and mixed ZIP passed",
    );
  } finally {
    await b.close();
  }
})();
