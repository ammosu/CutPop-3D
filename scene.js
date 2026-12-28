import { frame } from "./world.js";
export { schedule } from "./motion.js";
export function canvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function box(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
}
const ink = "#211e39",
  cream = "#fff6e8",
  yellow = "#ffae28";
function shape(c, path, color, stroke = 0) {
  let p = new Path2D(path);
  c.fillStyle = color;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = ink;
    c.lineWidth = stroke;
    c.lineJoin = "round";
    c.stroke(p);
  }
}
export const names = ["墨鏡貓", "小幽靈", "西瓜", "吐司", "小青蛙"];
export function sample(i) {
  const im = canvas(800),
    c = im.getContext("2d");
  c.scale(2, 2);
  box(
    c,
    0,
    0,
    400,
    400,
    0,
    ["#8454ea", "#ff814f", "#76decc", "#ff99bd", "#5392f6"][i],
  );
  for (let [x, y] of [
    [43, 35],
    [355, 52],
    [56, 346],
    [345, 325],
  ]) {
    c.save();
    c.translate(x, y);
    shape(c, "M0 -24 Q3 -4 20 0 Q3 4 0 24 Q-3 4 -20 0 Q-3 -4 0 -24", cream);
    c.restore();
  }
  if (i === 0) {
    shape(
      c,
      "M58 171 L67 47 Q70 31 87 43 L158 92 Q200 82 242 92 L313 43 Q330 31 333 47 L342 171 Q405 341 200 354 Q-5 341 58 171",
      yellow,
      12,
    );
    shape(c, "M90 135L91 78L134 110Z M310 135L309 78L266 110Z", "#ff7471");
    shape(
      c,
      "M155 98L170 135L183 93L200 149L216 93L232 135L245 98Q200 86 155 98",
      "#da681d",
    );
    box(c, 107, 232, 186, 99, 52, cream);
    box(c, 39, 155, 322, 22, 7, ink);
    for (let x of [56, 209]) {
      box(c, x, 158, 135, 84, [5, 5, 45, 45], ink);
      for (let k of [0, 25]) {
        c.save();
        c.translate(x + k, 0);
        shape(c, "M22 217L53 176H68L37 217Z", "#a8dbff");
        c.restore();
      }
    }
    shape(c, "M181 252H219L200 272Z", ink);
    shape(c, "M156 275Q175 299 200 270Q225 299 244 275", "transparent", 8);
  } else if (i === 1) {
    shape(
      c,
      "M69 345V180a131 131 0 1 1 262 0V345l-65 -42 -66 42 -65 -42Z",
      cream,
      12,
    );
  } else if (i === 2) {
    for (let [r, col] of [
      [174, ink],
      [163, "#289351"],
      [135, cream],
      [119, "#ff4059"],
    ]) {
      c.beginPath();
      c.arc(200, 145, r, 0, Math.PI);
      c.fillStyle = col;
      c.fill();
    }
    for (let x of [119, 174, 226, 281]) dot(c, x, 181, 8, ink);
    return im;
  } else if (i === 3) {
    shape(c, "M80 340V191C-76 14 476 14 320 191V340Z", cream, 35);
    shape(c, "M80 340V191C-76 14 476 14 320 191V340Z", cream, 17);
    box(c, 164, 87, 72, 47, 8, yellow);
  } else {
    for (let r of [71, 60])
      for (let x of [114, 286]) dot(c, x, 137, r, r === 71 ? ink : "#91e442");
    box(c, 33, 121, 334, 211, 105, ink);
    box(c, 44, 131, 312, 190, 93, "#91e442");
  }
  for (let x of [125, 275]) {
    dot(c, x, i === 4 ? 141 : 185, 22, ink);
    dot(c, x - 5, i === 4 ? 134 : 177, 6, "white");
    box(c, x - 23, 222, 46, 21, 11, "#ff8979");
  }
  shape(c, "M169 225Q200 271 231 225", "transparent", 10);
  return im;
}
// Integral channels keep each colour query constant time.
export function palette(im) {
  const c = canvas(512).getContext("2d", { willReadFrequently: true });
  c.drawImage(im, 0, 0, 512, 512);
  const data = c.getImageData(0, 0, 512, 512).data,
    cache = new Map();
  const sums = [0, 1, 2].map((k) => {
    let a = new Uint32Array(513 ** 2);
    for (let y = 1; y <= 512; y++) {
      let s = 0;
      for (let x = 1; x <= 512; x++) {
        s += data[((y - 1) * 512 + x - 1) * 4 + k];
        a[y * 513 + x] = a[(y - 1) * 513 + x] + s;
      }
    }
    return a;
  });
  return (x, y, w, h) => {
    x *= 512;
    y *= 512;
    w *= 512;
    h *= 512;
    let p = y * 513 + x,
      q = p + 513 * h,
      key = p * 1e6 + w * 1000 + h;
    if (!cache.has(key))
      cache.set(
        key,
        "rgb(" +
          sums
            .map((a) =>
              Math.round((a[q + w] - a[q] - a[p + w] + a[p]) / (w * h)),
            )
            .join(",") +
          ")",
      );
    return cache.get(key);
  };
}
function txt(c, s, x, y, size, width, color = "white", outline = 0) {
  c.font = "900 " + size + 'px "Arial Black","Microsoft JhengHei",sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  if (outline) {
    c.strokeStyle = ink;
    c.lineWidth = outline;
    c.strokeText(s, x, y + 3, width);
    c.strokeText(s, x, y, width);
  }
  c.fillStyle = color;
  c.fillText(s, x, y, width);
}
function lines(c, s, y, size, color) {
  let a = [s];
  if (
    Array.from(s).reduce((len, v) => len + (v.charCodeAt(0) > 255 ? 2 : 1), 0) >
    17
  ) {
    let k = Math.floor(s.length / 2),
      i = s.lastIndexOf(" ", k + 2);
    if (i < k - 4) i = k;
    let chars = Array.from(s);
    a = [chars.slice(0, i).join(""), chars.slice(i).join("").trim()];
  }
  a.forEach((v, i) =>
    txt(
      c,
      v,
      270,
      y + (i - (a.length - 1) / 2) * size * 1.1,
      size,
      473,
      color,
      10,
    ),
  );
}

export function render(cv, t, o, samples = 1) {
  const c = cv.getContext("2d"),
    { reveal } = o.plan;
  c.save();
  try {
    const scale = Math.min(cv.width, cv.height) / 540;
    c.scale(scale, scale);
    let middle;
    for (let i = 0; i < samples; i++) {
      const offset = (((i + 0.5) / samples - 0.5) * 0.54) / (o.fps || 30);
      const p = frame(c, Math.max(0, t + offset), o, 1 / (i + 1));
      if (i === Math.floor(samples / 2)) middle = p;
    }
    const { k, pixels } = middle;
    if (o.wide) {
      const shade = c.createLinearGradient(0, 0, 405, 0);
      shade.addColorStop(0, "rgba(14,12,34,.68)");
      shade.addColorStop(0.7, "rgba(14,12,34,.49)");
      shade.addColorStop(1, "rgba(14,12,34,0)");
      c.fillStyle = shade;
      c.fillRect(0, 0, 405, 540);
      c.translate(184, 0);
      c.scale(0.665, 0.665);
      c.translate(-270, 0);
    }
    lines(
      c,
      o.question,
      o.wide ? (o.counter >= 2 && t < reveal ? 406 : 330) : 105,
      49,
      "#fff",
    );
    if (t >= reveal) {
      let u = Math.min(1, (t - reveal) * 4);
      c.save();
      c.translate(270, o.wide ? 490 : 840);
      let s = 0.78 + 0.22 * u + 0.095 * Math.sin(Math.PI * u);
      c.scale(s, s);
      c.translate(-270, 0);
      lines(c, o.answer, 0, 47, "#ffdf4e");
      c.restore();
    } else if (o.counter < 2) {
      let values = [
        [document.documentElement.lang === "en" ? "Cuts" : "刀數", k],
        [document.documentElement.lang === "en" ? "Pixels" : "像素", pixels],
      ].slice(0, 2 - o.counter);
      if (o.wide) c.translate(0, -350);
      values.forEach(([name, val], i) => {
        let x = 270 + (i - (values.length - 1) / 2) * 214;
        box(c, x - 98, 794, 196, 66, 23, ink);
        txt(c, name, x - 43, 826, 22, 83);
        txt(c, String(val), x + 43, 826, 32, 88, "#ffda57");
      });
    }
  } finally {
    c.restore();
  }
}
