const { chromium } = require("playwright-core");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const { unzipSync } = require("fflate");
(async () => {
  const folder = "eight-output";
  fs.mkdirSync(folder, { recursive: true });
  let browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await browser.newPage();
    p.on("pageerror", (e) => console.error(e));
    await p.goto(require("url").pathToFileURL(__dirname + "/CutPop.html").href);
    let images = await p.evaluate(() => {
      const list = [];
      for (let i = 0; i < 8; i++) {
        const c = document.createElement("canvas");
        c.width = i % 2 ? 960 : 720;
        c.height = i % 2 ? 720 : 960;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "hsl(" + i * 45 + ",60%,42%)";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(
          document.querySelectorAll("#examples canvas")[i % 5],
          (c.width - 560) / 2,
          (c.height - 560) / 2,
          560,
          560,
        );
        ctx.font = "bold 56px sans-serif";
        ctx.fillStyle = "white";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), c.width / 2, c.height / 2 + 22);
        list.push(c.toDataURL().split(",")[1]);
      }
      return list;
    });
    await p.locator("#file").setInputFiles(
      images.map((img, i) => ({
        name: "sample" + i + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(img, "base64"),
      })),
    );
    await p.waitForSelector("#current");
    for (let i = 0; i < 8; i++) {
      await p.selectOption("#current", String(i));
      await p.selectOption("#aspect", "1:1");
      await p.fill("#answer", "第 " + (i + 1) + " 題");
      await p.locator("#position").press(i % 2 ? "ArrowRight" : "ArrowLeft");
    }
    for (let i = 7; i >= 0; i--) {
      await p.selectOption("#current", String(i));
      assert.equal(await p.inputValue("#answer"), "第 " + (i + 1) + " 題");
      assert.equal(await p.inputValue("#position"), i % 2 ? "51" : "49");
    }
    await p.locator("nav button").nth(2).click();
    await p.check("#macro");
    await p.selectOption("#quality", "film");
    await p.selectOption("#size", "720");
    const wait = p.waitForEvent("download", { timeout: 1200000 });
    await p.click("#save");
    const download = await wait;
    let files = unzipSync(fs.readFileSync(await download.path()));
    assert.equal(Object.keys(files).length, 8);
    for (let i = 1; i <= 8; i++) {
      const name = "CutPop-0" + i + ".mp4";
      const f = path.join(folder, name);
      fs.writeFileSync(f, files[name]);
      const streams = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-show_streams",
          "-of",
          "json",
          f,
        ]),
      ).streams;
      assert.equal(streams.length, 2);
      assert.equal(+streams[0].nb_frames, 1389);
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-xerror",
        "-i",
        f,
        "-f",
        "null",
        "-",
      ]);
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-ss",
        "22",
        "-i",
        f,
        "-vf",
        "scale=225:400",
        "-frames:v",
        "1",
        "-y",
        path.join(folder, i + ".png"),
      ]);
      console.log(name, files[name].length, "bytes, verified");
    }
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-i",
      path.join(folder, "%d.png"),
      "-vf",
      "tile=4x2",
      "-frames:v",
      "1",
      "-y",
      path.join(folder, "answers.png"),
    ]);
  } finally {
    await browser.close();
  }
})();
