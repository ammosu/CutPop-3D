const { chromium } = require("playwright-core");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    fs.mkdirSync("test-output", { recursive: true });
    for (const mode of process.argv[2]
      ? ["unsupported"]
      : ["unsupported", "missing", "native"]) {
      const p = await b.newPage({ offline: !process.argv[2] });
      p.on("pageerror", (e) => console.error(e.message));
      await p.addInitScript((mode) => {
        if (mode === "missing")
          Object.defineProperty(window, "AudioEncoder", { value: undefined });
        if (mode === "unsupported")
          AudioEncoder.isConfigSupported = async () => ({ supported: false });
      }, mode);
      await p.goto(
        process.argv[2] ||
          require("url").pathToFileURL(__dirname + "/CutPop.html").href,
      );
      await p.selectOption("#size", "360");
      await p.locator("nav button").nth(1).click();
      await p.selectOption("#grid", "16");
      const wait = p
        .waitForEvent("download", { timeout: 90000 })
        .catch(() => null);
      await p.click("#save");
      await p.waitForFunction(
        () => document.querySelector("#title").textContent !== "正在匯出",
      );
      assert.equal(
        await p.textContent("#title"),
        "影片已完成",
        await p.textContent("#message"),
      );
      const f = "test-output/" + mode + ".mp4";
      await (await wait).saveAs(f);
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
      const a = streams.find((s) => s.codec_type === "audio");
      assert.equal(a.codec_name, "aac");
      assert(Math.abs(a.duration - streams[0].duration) < 0.05);
      const pcm = execFileSync(
        "ffmpeg",
        ["-v", "error", "-i", f, "-vn", "-f", "s16le", "pipe:1"],
        { maxBuffer: 5000000 },
      );
      const { schedule } = await import("./motion.js");
      for (const { end } of schedule(16, 100, 2.5).cuts) {
        const i = Math.round(end * 48000);
        assert(
          new Int16Array(pcm.buffer, pcm.byteOffset + i * 2, 1700).some(
            (v) => Math.abs(v) > 3000,
          ),
        );
      }
      console.log(mode, a.codec_name, a.duration, "30 impacts OK");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
