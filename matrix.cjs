// Output endurance and decode checks. Run from this folder with Chrome and FFmpeg in PATH.
const { chromium } = require("playwright-core");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const folder = process.argv[3] || "matrix-output";
fs.mkdirSync(folder, { recursive: true });
const log = (data) =>
  fs.appendFileSync(
    path.join(folder, "results.jsonl"),
    JSON.stringify({ at: new Date(), ...data }) + "\n",
  );
const limit = Date.now() + Number(process.argv[2] || 5) * 60000;
const cases = [];
for (let speed of [75, 180, 100, 50, 140, 65, 90])
  for (let [n, quality] of [
    [16, "film"],
    [64, "60"],
    [32, "30"],
    [32, "film"],
    [16, "30"],
    [64, "film"],
    [16, "60"],
    [64, "30"],
    [32, "60"],
  ]) {
    let i = cases.length;
    cases.push({
      macro: i % 2 === 0,
      n,
      speed,
      quality,
      example: i % 5,
      tilt: [45, 10, 56, 34][i % 4],
      orbit: [20, -25, 0, 8, 25][i % 5],
      theme: (i + 1) % 3,
      height: [63, 25, 75, 53][i % 4],
      spread: [134, 50, 155, 100][i % 4],
      size: i === 0 ? 1080 : [720, 1080, 360][(i + Math.floor(i / 9)) % 3],
      sound: i % 3,
      volume: i % 3 === 2 ? 0 : 60,
    });
  }
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    p.on("pageerror", (e) => log({ error: e.message }));
    await p.goto(
      require("node:url").pathToFileURL(__dirname + "/CutPop.html").href,
    );
    for (let [i, c] of cases.entries()) {
      if (Date.now() > limit || fs.existsSync(path.join(folder, "stop"))) break;
      let begin = Date.now();
      const dur = await p.evaluate((c) => {
        const e = (k) => document.getElementById(k);
        document.querySelectorAll("#examples button")[c.example].click();
        for (let k of [
          "quality",
          "speed",
          "size",
          "tilt",
          "orbit",
          "height",
          "spread",
          "volume",
        ])
          e(k).value = c[k];
        e("macro").checked = c.macro;
        e("theme").selectedIndex = c.theme;
        e("sound").selectedIndex = c.sound;
        e("grid").value = c.n;
        e("grid").dispatchEvent(new Event("input", { bubbles: true }));
        return +e("seek").max;
      }, c);
      log({ start: i, c, dur });
      const wait = p.waitForEvent("download", { timeout: 1200000 });
      await p.click("#save");
      await p.waitForFunction(
        () => document.querySelector("#title").textContent !== "正在匯出",
        {},
        { timeout: 1200000 },
      );
      assert.equal(
        await p.locator("#title").textContent(),
        "影片已完成",
        await p.locator("#message").textContent(),
      );
      const download = await wait;
      const file = path.join(folder, "render-" + i + ".mp4");
      await download.saveAs(file);
      await download.delete();
      await p.click("#close");
      let streams = JSON.parse(
        execFileSync("ffprobe", [
          "-v",
          "error",
          "-show_streams",
          "-of",
          "json",
          file,
        ]),
      ).streams;
      let v = streams.find((s) => s.codec_type === "video"),
        a = streams.find((s) => s.codec_type === "audio"),
        fps = c.quality === "30" ? 30 : 60;
      assert.equal(v.width, c.size);
      assert.equal(v.height, (c.size * 16) / 9);
      assert.equal(v.codec_name, "h264");
      assert.equal(+v.nb_frames, Math.ceil(dur * fps));
      assert.equal(v.r_frame_rate, fps + "/1");
      if (c.volume) {
        assert.equal(a.codec_name, "aac");
        assert(Math.abs(a.duration - v.duration) < 0.08);
      } else assert(!a);
      const check = execFileSync(
        "ffmpeg",
        [
          "-v",
          "error",
          "-xerror",
          "-i",
          file,
          "-map",
          "0:v",
          "-vf",
          "crop=iw:ih/3:0:ih/3,scale=16:12,format=gray",
          "-f",
          "rawvideo",
          "pipe:1",
        ],
        { maxBuffer: 20000000 },
      );
      let low = 255;
      for (let t = 0; t < check.length; t += 192) {
        const tile = check.subarray(t, t + 192);
        low = Math.min(low, Math.max(...tile) - Math.min(...tile));
      }
      assert.equal(check.length, 192 * v.nb_frames);
      assert(low > 5);
      log({
        done: i,
        frames: +v.nb_frames,
        bytes: fs.statSync(file).size,
        low,
        elapsed: (Date.now() - begin) / 1000,
      });
      if (i > 0) fs.unlinkSync(file);
    }
    log({ finished: true });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  log({ error: e.message });
  console.error(e);
  process.exitCode = 1;
});
