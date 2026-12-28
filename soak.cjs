// Exercise real-time playback and repeated scene changes without reloading.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const maxMinutes = Number(process.argv[2] || 10);
const out = process.argv[3] || "soak-log";
fs.mkdirSync(out, { recursive: true });
const write = (info) =>
  fs.appendFileSync(
    path.join(out, "checks.jsonl"),
    JSON.stringify({ at: new Date(), ...info }) + "\n",
  );
(async () => {
  let b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1120, height: 900 } });
    p.on("console", (m) => {
      if (m.type() === "error" || m.text().includes("context lost"))
        write({ error: m.text() });
    });
    p.on("pageerror", (e) => write({ error: e.message }));
    await p.goto(require("url").pathToFileURL(__dirname + "/CutPop.html").href);
    await p.click("#mute");
    const start = Date.now();
    const presets = [];
    for (let speed of [100, 180, 50, 125, 70])
      for (let orbit of [12, -25, 0, 25, -5])
        for (let n of [16, 32, 64]) presets.push({ n, orbit, speed });
    for (let i = 0; Date.now() - start < maxMinutes * 60000; i++) {
      const config = {
        ...presets[i % presets.length],
        tilt: [10, 36, 56, 48][i % 4],
        height: [25, 52, 75, 38, 66][i % 5],
        theme: Math.floor(i / 2) % 3,
        rate: [0.5, 1, 0.25, 1, 0.5, 0.25, 1][i % 7],
        spread: [50, 100, 155, 120][Math.floor(i / 2) % 4],
        example: i % 5,
      };
      const duration = await p.evaluate((o) => {
        const e = (k) => document.getElementById(k);
        document.querySelectorAll("#examples button")[o.example].click();
        for (let k of ["height", "tilt", "spread", "orbit", "speed", "rate"])
          e(k).value = o[k];
        if (+e("rate").value !== o.rate) throw Error("invalid preview rate");
        e("macro").checked = o.example % 2 === 0;
        e("glide").checked = o.example !== 1;
        e("theme").selectedIndex = o.theme;
        e("grid").value = o.n;
        e("grid").dispatchEvent(new Event("input", { bubbles: true }));
        e("rewind").click();
        return +e("seek").max;
      }, config);
      const first = Date.now();
      write({ start: i, config, duration });
      if (fs.existsSync(path.join(out, "stop"))) break;
      for (let f of [0.064, 0.31, 0.635, 0.92, 1]) {
        if (fs.existsSync(path.join(out, "stop"))) break;
        const scheduled =
          (duration * f * 1000) / config.rate + (f === 1 ? 450 : 0);
        await p.waitForTimeout(Math.max(0, scheduled - (Date.now() - first)));
        const frame = await p.evaluate(() => {
          let c = document.querySelector("#screen"),
            ctx = c.getContext("2d"),
            v = ctx.getImageData(0, 0, c.width, c.height).data;
          let sum = 0,
            sq = 0,
            n = 0;
          for (let i = 200 * 540 * 4; i < 730 * 540 * 4; i += 4 * 47) {
            let l = (v[i] + v[i + 1] + v[i + 2]) / 3;
            sum += l;
            sq += l * l;
            n++;
          }
          return {
            sec: +document.querySelector("#seek").value,
            std: Math.round(Math.sqrt(sq / n - (sum / n) ** 2)),
            heap: Math.round(
              (performance.memory?.usedJSHeapSize || 0) / 1048576,
            ),
          };
        });
        const skew =
          frame.sec -
          Math.min(duration, ((Date.now() - first) / 1000) * config.rate);
        const ok = frame.std > 4 && Math.abs(skew) < 0.5;
        write({ i, f, ...frame, skew, ok });
        if (!ok || f === 0.31)
          await p.locator("#screen").screenshot({
            path: path.join(out, "frame-" + i + "-" + f + ".png"),
          });
      }
    }
    write({ done: true });
  } finally {
    await b.close();
  }
})();
