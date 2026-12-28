const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ offline: !process.argv[2] });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && /shader|WebGL/i.test(m.text()))
        errors.push(m.text());
    });
    await p.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.previews = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        const samples = this.buffer.getChannelData(0).subarray(25000, 145000);
        window.previews.push(samples.reduce((a, x) => a + x * x, 0));
        return start.apply(this, args);
      };
    });
    await p.goto(
      process.argv[2] ||
        require("url").pathToFileURL(path.resolve("CutPop.html")).href,
    );
    fs.mkdirSync("test-output", { recursive: true });
    const tab = (i) => p.locator("nav button").nth(i).click();
    assert.equal(
      await p.locator("#counter").evaluate((el) => el.selectedIndex),
      1,
    );
    await p.selectOption("#size", "360");
    await tab(1);
    assert(!(await p.isChecked("#showBoard")));
    assert.equal(await p.inputValue("#material"), "jelly");
    assert.equal(await p.inputValue("#format"), "portrait");
    await p.selectOption("#format", "landscape");
    await p.selectOption("#grid", "16");
    await p.locator("#speed").press("End");
    await tab(2);
    await p.selectOption("#quality", "30");
    await tab(3);
    for (const index of [4, 5, 6, 2, 3]) {
      await p.selectOption("#sound", { index });
      await p.click("#listen");
    }
    const previews = await p.evaluate(() => window.previews);
    assert.equal(previews[3], 0);
    assert.equal(previews[4], previews[0]);
    assert.equal(new Set(previews).size, 4);
    await tab(4);
    const levels = new Set();
    for (const name of ["jelly", "pudding", "crystal", "solid"]) {
      await p.selectOption("#material", name);
      assert.equal(await p.isVisible("#gelSettings"), name !== "solid");
      if (name === "crystal") {
        await p.locator("#clarity").press("End");
        await p.locator("#bounce").press("Home");
      }
      await p.click("#audition");
      const wait = p.waitForEvent("download", { timeout: 120000 });
      await p.click("#save");
      const file = "test-output/" + name + ".mp4";
      await (await wait).saveAs(file);
      await p.click("#close");
      const dims = execFileSync("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height",
        "-of",
        "csv=p=0",
        file,
      ])
        .toString()
        .trim();
      assert.equal(dims, "640,360");
      const pcm = execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-i",
          file,
          "-vn",
          "-ac",
          "1",
          "-ar",
          "48000",
          "-f",
          "s16le",
          "pipe:1",
        ],
        { maxBuffer: 5000000 },
      );
      const a = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
      const rms = Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
      const peak = a.reduce((s, x) => Math.max(s, Math.abs(x)), 0);
      console.log(name, rms, peak);
      assert(rms > 100 && peak < 32767);
      levels.add(Math.round(rms));
    }
    assert.equal(levels.size, 4);
    await p.selectOption("#material", "jelly");
    assert(await p.isVisible("#gelSettings"));
    await p.selectOption("#material", "pudding");
    await tab(1);
    await p.check("#showBoard");
    await p.selectOption("#counter", { index: 0 });
    await p.click("#reset");
    assert.equal(
      await p.locator("#counter").evaluate((el) => el.selectedIndex),
      1,
    );
    assert(!(await p.isChecked("#showBoard")));
    assert.equal(await p.inputValue("#material"), "jelly");
    assert.equal(await p.inputValue("#format"), "portrait");
    for (const [format, color, channel] of [
      ["landscape", "blue", 2],
      ["portrait", "red", 0],
    ]) {
      await p.selectOption("#format", format);
      const url = await p.evaluate((color) => {
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const ctx = c.getContext("2d");
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 64, 64);
        return c.toDataURL();
      }, color);
      await p.locator("#file").setInputFiles({
        name: format + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(url.split(",")[1], "base64"),
      });
      await p.waitForFunction(
        (name) => document.querySelector("#current").textContent.includes(name),
        format,
      );
      await p.locator("#seek").press("Home");
      const rgb = await p.evaluate(() => {
        const c = document.querySelector("#screen");
        const data = c
          .getContext("2d")
          .getImageData(c.width === 960 ? 620 : 240, c.height / 2, 60, 60).data;
        return [0, 1, 2].map(
          (k) => data.reduce((s, x, i) => s + (i % 4 === k ? x : 0), 0) / 3600,
        );
      });
      console.log(format, rgb);
      assert(rgb[channel] > rgb[2 - channel] + 50);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
