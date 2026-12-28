import { options, loadPreset, keys } from "./jelly.js";
import { restore, remember, forget } from "./preferences.js";
import { t as tr, initLanguage } from "./language.js";
import { bindImports, decodeImage } from "./imports.js";
import { Zip, ZipPassThrough } from "fflate";
import { canvas, render, sample, names, schedule, palette } from "./scene.js";
import { track, encode } from "./encode.js";
const $ = (s) => document.getElementById(s),
  all = (s) => Array.from(document.querySelectorAll(s));
const paths = {
  gel: "M12 2 2 7v10l10 5 10-5V7L12 2M2 7l10 5 10-5M12 12v10",
  camera: "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0",
  pic: "M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M15 8h1",
  cut: "M4 4l16 16M4 20L20 4M7 4a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 20a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  sound: "M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
  quiet: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
  info: "M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.5",
  download: "M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6",
  play: "M6 4l13 8-13 8Z",
  pause: "M7 4v16M17 4v16",
  full: "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
};
function icon(k) {
  return (
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="' +
    (k === "play" ? "currentColor" : "none") +
    '" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[k] +
    '"/></svg>'
  );
}
all("[data-icon]").forEach((b) =>
  b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon)),
);
let o = {},
  source,
  time = 0,
  playing = false,
  start,
  raf,
  muted = false,
  ctx,
  node,
  abort,
  url;
function dialog(title, message) {
  $("title").textContent = title;
  $("message").textContent = message;
  $("pick").hidden = true;
  $("again").hidden = true;
  document.querySelector("progress").hidden = true;
  $("close").textContent = tr("關閉");
  if (!$("modal").open) $("modal").showModal();
}
$("close").onclick = () => (abort ? abort.abort() : $("modal").close());
$("modal").oncancel = (e) => {
  if ($("close").disabled) {
    e.preventDefault();
    return;
  }
  if (abort) {
    e.preventDefault();
    abort.abort();
  }
};
$("help").onclick = () => {
  pause();
  dialog(
    tr("用一張圖做猜謎短片"),
    document.documentElement.lang === "en"
      ? "Choose a sample or drop an image, then enter your question and answer. Adjust the pace in Cuts. Press Space to play or pause, drag the timeline to seek, or use the comma and period keys to step one frame. Prev cut and Next cut jump to blade contact. Slow motion affects preview only. Enable a first-cut close-up in Camera. The initial preview shows a mid-cut frame. Export always starts at the beginning. This browser remembers settings and the opening question. Reset clears them. Images, filenames and answers are cleared on reload."
      : "選擇範例或拖入圖片，填入問題與答案。切換「切割」調整節奏，按空白鍵播放或暫停，也可以拖曳時間軸。「上一刀」和「下一刀」可檢查接觸砧板的瞬間，慢放只影響預覽。按逗號或句點可往前或往後移動一格。「鏡頭」可開啟第一刀特寫。初始畫面停在切割中段，播放及匯出會從頭開始。此瀏覽器會自動記住設定和開場問題，按「重設」可清除。圖片、檔名和答案不會儲存。建議使用 Windows 電腦版 Chrome 或 Edge 匯出。",
  );
};
all("nav button").forEach(
  (b, i) =>
    (b.onclick = () => {
      all(".pane").forEach((p, j) => {
        p.hidden = i !== j;
        all("nav button")[j].setAttribute("aria-pressed", i === j);
      });
    }),
);
all("nav button")[0].click();
function clock(t) {
  return (
    Math.floor(t / 60) +
    ":" +
    String(Math.floor(t) % 60).padStart(2, "0") +
    "." +
    (Math.floor(t * 10) % 10)
  );
}
function draw() {
  try {
    render($("screen"), time, o);
  } catch (e) {
    pause();
    if (!$("modal").open)
      dialog(
        tr("無法顯示 3D 場景"),
        tr(
          "請確認 Chrome 已啟用硬體加速與 WebGL 2，關閉其他耗用顯示記憶體的分頁後重試。 ",
        ) + e.message,
      );
    return false;
  }
  $("seek").value = time;
  $("now").textContent = clock(time);
  return true;
}
function stopAudio() {
  node?.stop();
  node = null;
}
const playbackRate = () => Number($("rate").value) || 1;
function playAudio(from, length, rate = playbackRate()) {
  stopAudio();
  ctx ??= new AudioContext();
  ctx.resume();
  const data = track(o),
    buffer = ctx.createBuffer(1, data.length, 48000);
  buffer.copyToChannel(data, 0);
  node = ctx.createBufferSource();
  node.buffer = buffer;
  node.playbackRate.value = rate;
  node.connect(ctx.destination);
  node.start(0, from, length);
}
function pause() {
  playing = false;
  stopAudio();
  cancelAnimationFrame(raf);
  $("play").innerHTML = icon("play");
}
function tick() {
  time = Math.min(
    o.plan.duration,
    ((performance.now() - start) * playbackRate()) / 1000,
  );
  if (!draw()) return;
  if (time >= o.plan.duration) pause();
  else raf = requestAnimationFrame(tick);
}
let poster = true;
function toggle() {
  if (playing) return pause();
  if (poster || time >= o.plan.duration) time = 0;
  poster = false;
  playing = true;
  $("play").innerHTML = icon("pause");
  if (!muted) playAudio(time, o.plan.duration - time);
  start = performance.now() - (time * 1000) / playbackRate();
  tick();
}
$("prev").onclick = () => jump(-1);
$("next").onclick = () => jump(1);
$("rate").onchange = () => {
  remember(muted, originalQuestion);
  if (playing) {
    pause();
    toggle();
  }
};
$("rewind").onclick = () => {
  pause();
  poster = true;
  toggle();
};
function jump(dir) {
  pause();
  poster = false;
  const cuts = o.plan.cuts;
  time =
    dir > 0
      ? (cuts.find((c) => c.end > time + 0.002)?.end ?? o.plan.duration)
      : (cuts.findLast((c) => c.end < time - 0.002)?.end ?? 0);
  draw();
}
$("play").onclick = toggle;
$("screen").onclick = toggle;
$("seek").oninput = (e) => {
  pause();
  poster = false;
  time = +e.target.value;
  draw();
};
$("listen").onclick = () => {
  pause();
  playAudio(0.52, 2.6, 1);
};
function setMuted(value) {
  muted = value;
  $("mute").setAttribute("aria-pressed", String(muted));
  $("mute").innerHTML = icon(muted ? "quiet" : "sound");
}
$("mute").onclick = () => {
  setMuted(!muted);
  remember(muted, originalQuestion);
  if (muted) stopAudio();
  else if (playing) playAudio(time, o.plan.duration - time);
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("screen").requestFullscreen();
document.onkeydown = (e) => {
  if (
    !$("modal").open &&
    !e.target.closest("input,select,textarea") &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    ["Comma", "Period"].includes(e.code)
  ) {
    e.preventDefault();
    pause();
    poster = false;
    const next = Math.round(time * o.fps) + (e.code === "Comma" ? -1 : 1);
    time = Math.max(0, Math.min(o.plan.duration, next / o.fps));
    draw();
    return;
  }
  if (
    e.code === "Space" &&
    !$("modal").open &&
    !e.target.closest("input,select,button")
  ) {
    e.preventDefault();
    toggle();
  }
};
function region(source, position, aspect) {
  const { width: w, height: h } = source;
  const [a, b] = aspect.split(":").map(Number);
  const auto = aspect === "auto";
  const ratio = auto ? Math.max(1 / 3, Math.min(4, w / h)) : a / b;
  const sx = Math.min(1, ratio),
    sz = Math.min(1, 1 / ratio);
  const im = canvas(Math.round(1080 * sx), Math.round(1080 * sz)),
    ctx = im.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, im.width, im.height);
  const scale = auto
    ? Math.min(im.width / w, im.height / h)
    : Math.max(im.width / w, im.height / h);
  const anchor = auto ? 0.5 : position / 100;
  ctx.drawImage(
    source,
    (im.width - w * scale) * anchor,
    (im.height - h * scale) * anchor,
    w * scale,
    h * scale,
  );
  return { im, sx, sz, color: palette(im) };
}
function crop() {
  const aspect = $("aspect").value;
  const part = region(source, $("position").value, aspect);
  const { im, sx, sz } = part;
  const ratio = sx / sz;
  $("crop").hidden =
    aspect === "auto" || Math.abs(source.width / source.height - ratio) < 1e-6;
  updateRatioLabel(aspect, ratio);
  const thumb = $("thumb").getContext("2d");
  thumb.clearRect(0, 0, 156, 156);
  thumb.drawImage(im, 78 * (1 - sx), 78 * (1 - sz), 156 * sx, 156 * sz);
  Object.assign(o, part);
}
function updateRatioLabel(aspect, ratio) {
  $("ratioLabel").textContent =
    aspect === "auto"
      ? source.width +
        " × " +
        source.height +
        (Math.abs(source.width / source.height - ratio) > 0.00001
          ? tr(" · 補白")
          : "")
      : tr("裁切成 ") + aspect;
}
function update(e) {
  if (e?.target === $("material")) loadPreset($("material").value);
  if (e?.target === $("material") || keys.includes(e?.target?.id))
    poster = true;
  pause();
  if (e?.target === $("position") || e?.target === $("aspect")) crop();
  const val = (id) => +$(id).value;
  let n = val("grid"),
    plan = schedule(n, val("speed"), val("hold"));
  if (e?.target === $("macro")) {
    time = plan.cuts[0].end;
    poster = true;
  } else if (
    e?.target === $("answer") ||
    e?.target === $("hold") ||
    e?.target === $("aspect") ||
    e?.target === $("position")
  ) {
    poster = true;
    time = plan.reveal + 0.6;
  } else if (
    poster ||
    ["question", "grid", "speed", "counter", "theme", "position"].includes(
      e?.target.id,
    )
  ) {
    poster = true;
    time =
      plan.cuts[17].start + (plan.cuts[17].end - plan.cuts[17].start) * 0.78;
  }

  time = Math.min(time, plan.duration);
  const wide = $("format").value === "landscape";
  const screen = $("screen");
  if (screen.width !== (wide ? 960 : 540)) {
    screen.width = wide ? 960 : 540;
    screen.height = wide ? 540 : 960;
    screen.classList.toggle("wide", wide);
  }
  o = {
    ...o,
    wide,
    n,
    plan,
    question: $("question").value,
    answer: $("answer").value,
    tilt: val("tilt"),
    orbit: val("orbit"),
    height: val("height") / 100,
    spread: val("spread") / 100,
    glide: $("glide").checked,
    macro: $("macro").checked,
    fps: $("quality").value === "30" ? 30 : 60,
    samples: $("quality").value === "film" ? 5 : 1,
    theme: $("theme").selectedIndex,
    showBoard: $("showBoard").checked,
    counter: $("counter").selectedIndex,
    gel: options(),
    sound: $("sound").selectedIndex,
    chime: $("chime").checked,
    volume: val("volume") / 100,
  };
  $("seek").max = plan.duration;
  $("total").textContent = clock(plan.duration);
  all("output").forEach((el) => {
    let id = el.parentNode.htmlFor;
    el.value =
      val(id) +
      (id === "orbit" || id === "tilt"
        ? "°"
        : id === "hold" || id === "decay"
          ? tr(" 秒")
          : "%");
  });
  draw();
}
$("settings").oninput = (e) => {
  if (e.target === $("answer")) defaultAnswer = null;
  if (batch.length) {
    batch[active].aspect = $("aspect").value;
    batch[active].answer = $("answer").value;
    batch[active].position = $("position").value;
  }
  if (e.target !== $("file") && e.target !== $("size")) update(e);
  if (!["file", "current", "answer"].includes(e.target.id))
    remember(muted, originalQuestion);
};
$("settings").onsubmit = (e) => e.preventDefault();
let defaultAnswer = null;
let batch = [],
  active = 0;
function refresh() {
  $("queue").hidden = batch.length < 2;
  $("current").replaceChildren(
    ...batch.map(
      (b, i) => new Option(i + 1 + " / " + batch.length + "　" + b.name, i),
    ),
  );
  $("current").value = active;
  $("save").innerHTML =
    icon("download") + (batch.length > 1 ? tr("匯出 ZIP") : tr("匯出 MP4"));
}
function switchTo(i) {
  defaultAnswer = null;
  active = i;
  const item = batch[i];
  source = item.image;
  $("aspect").value = item.aspect;
  $("position").value = item.position;
  $("answer").value = item.answer;
  refresh();
  crop();
  poster = true;
  update();
}
$("current").onchange = (e) => switchTo(+e.target.value);
$("remove").onclick = () => {
  batch.splice(active, 1);
  switchTo(Math.min(active, batch.length - 1));
};
function choose(i, im = sample(i)) {
  batch = [];
  refresh();
  if (source?.close) source.close();
  source = im;
  all("#examples button").forEach((b, j) =>
    b.setAttribute("aria-pressed", i === j),
  );
  defaultAnswer = i;
  $("answer").value = tr(names[i]) || "";
  crop();
  poster = true;
  update();
}
names.forEach((name, i) => {
  let b = document.createElement("button");
  b.type = "button";
  b.title = name;
  b.setAttribute("aria-label", name);
  b.onclick = () => choose(i);
  b.append(sample(i));
  $("examples").append(b);
});
$("reset").onclick = () => {
  forget();
  setMuted(false);
  $("settings").reset();
  loadPreset("jelly");
  originalQuestion = true;
  translateSamples();
  $("rate").value = "1";
  choose(0);
  all("nav button")[0].click();
};

function importError(message) {
  pause();
  dialog(tr("無法讀取圖片"), message);
  $("pick").hidden = false;
}
$("pick").onclick = () => {
  $("modal").close();
  $("file").click();
};
bindImports($("file"), upload, importError, () => $("modal").open || !!abort);

async function upload(list) {
  let files = Array.from(list);
  if (!files.length || abort) return;
  pause();
  if (files.length > 8)
    return dialog(tr("每批最多 8 張"), tr("請分批製作，以減少記憶體用量。"));
  dialog(tr("正在載入圖片"), tr("請稍候…"));
  $("close").disabled = true;
  let items = [];
  try {
    for (let file of files) {
      let bitmap = await decodeImage(file);
      let scale = Math.min(1, 2160 / Math.max(bitmap.width, bitmap.height));
      let image = canvas(
        Math.max(1, Math.round(scale * bitmap.width)),
        Math.max(1, Math.round(scale * bitmap.height)),
      );
      image.getContext("2d").drawImage(bitmap, 0, 0, image.width, image.height);
      bitmap.close?.();
      items.push({
        image,
        name: file.name,
        position: $("position").value,
        aspect: $("aspect").value,
        answer: "",
      });
    }
    batch = items;
    all("#examples button").forEach((b) =>
      b.setAttribute("aria-pressed", false),
    );
    all("nav button")[0].click();
    switchTo(0);
    $("modal").close();
  } catch {
    importError(
      tr("無法讀取「") +
        files[items.length]?.name +
        tr("」。請確認檔案可開啟，並使用 JPG、PNG、WebP、AVIF、GIF 或 BMP。"),
    );
  } finally {
    $("close").disabled = false;
  }
}
function download() {
  let a = document.createElement("a");
  a.href = url;
  a.download = "CutPop-3D-" + Date.now() + (batch.length > 1 ? ".zip" : ".mp4");
  a.click();
}
$("again").onclick = download;
$("save").onclick = async () => {
  pause();
  abort = new AbortController();
  dialog(tr("正在匯出"), tr("準備編碼…"));
  $("close").textContent = tr("取消匯出");
  const bar = document.querySelector("progress");
  bar.hidden = false;
  bar.value = 0;
  try {
    let blob,
      parts = [],
      count = batch.length || 1;
    const zip = new Zip((error, data) => {
      if (error) throw error;
      parts.push(new Blob([data]));
    });
    for (let i = 0; i < count; i++) {
      let item = batch[i],
        options =
          count === 1
            ? o
            : {
                ...o,
                ...region(item.image, item.position, item.aspect),
                answer: item.answer,
              };
      blob = await encode(
        options,
        +$("size").value,
        (v) => {
          bar.value = (i + v) / count;
          $("message").textContent =
            tr("正在製作影片 ") +
            (i + 1) +
            " / " +
            count +
            "　" +
            Math.floor(bar.value * 100) +
            "%";
        },
        abort.signal,
      );
      if (count > 1) {
        // Flush each video as independent ZIP chunks rather than building a second full-size array.
        const file = new ZipPassThrough("CutPop-0" + (i + 1) + ".mp4");
        zip.add(file);
        const chunk = 4 * 1024 * 1024;
        for (let at = 0; at < blob.size; at += chunk) {
          abort.signal.throwIfAborted();
          file.push(
            new Uint8Array(await blob.slice(at, at + chunk).arrayBuffer()),
            at + chunk >= blob.size,
          );
        }
      }
      abort.signal.throwIfAborted();
    }
    if (count > 1) {
      zip.end();
      blob = new Blob(parts, {
        type: "application/zip",
      });
    }
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    dialog(
      tr("影片已完成"),
      $("size").value +
        "p　·　" +
        o.fps +
        " fps　·　" +
        (blob.size / 1e6).toFixed(1) +
        " MB",
    );
    $("again").hidden = false;
    download();
  } catch (e) {
    if (abort.signal.aborted) $("modal").close();
    else dialog(tr("匯出失敗"), e.message);
  } finally {
    abort = null;
  }
};
let originalQuestion = true;
$("question").addEventListener("input", () => {
  originalQuestion = false;
});
const saved = restore();
originalQuestion = saved.originalQuestion;
setMuted(saved.muted);
$("audition").onclick = () => $("listen").click();
function translateSamples() {
  if (originalQuestion)
    o.question = $("question").value = tr("猜猜是哪個迷因？");
  all("#examples button").forEach((button, i) => {
    button.title = tr(names[i]);
    button.setAttribute("aria-label", button.title);
  });
}
initLanguage(() => {
  translateSamples();
  if (defaultAnswer !== null) {
    o.answer = $("answer").value = tr(names[defaultAnswer]);
  }
  refresh();
  updateRatioLabel($("aspect").value, o.sx / o.sz);
  document.querySelector("label[for=hold] output").value =
    $("hold").value + tr(" 秒");
  document.querySelector("label[for=decay] output").value =
    $("decay").value + tr(" 秒");
  draw();
});
translateSamples();
choose(0);
