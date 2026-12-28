import { t as tr } from "./language.js";
// Keep drops local: an OS path or remote URL is not permission to read a file.
export function bindImports(input, upload, report, busy) {
  const hint = document.getElementById("dropHint");
  let timer;
  function highlight(on) {
    clearTimeout(timer);
    document.body.classList.toggle("dragging", on);
    hint.hidden = !on;
    if (on) timer = setTimeout(() => highlight(false), 1800);
  }
  const types = (d) => Array.from(d?.types || []);
  const files = (d) => {
    const list = Array.from(d?.files || []);
    if (list.length) return list;
    return Array.from(d?.items || [])
      .filter((x) => x.kind === "file")
      .map((x) => x.getAsFile())
      .filter(Boolean);
  };
  input.onchange = () => {
    highlight(false);
    const selected = Array.from(input.files);
    input.value = "";
    if (selected.length && !busy()) upload(selected);
  };
  function over(e) {
    const t = types(e.dataTransfer);
    if (
      !t.includes("Files") &&
      !t.includes("text/uri-list") &&
      !t.includes("application/x-moz-file")
    )
      return;
    if (!busy()) highlight(true);
    // A real file input accepts native file drops even when JS file lists are protected.
    if (e.target === input && !busy() && t.includes("Files")) return;
    e.preventDefault();
    if (
      ["all", "copy", "copyMove", "copyLink", "uninitialized"].includes(
        e.dataTransfer.effectAllowed,
      )
    )
      e.dataTransfer.dropEffect = "copy";
  }
  window.addEventListener("dragenter", over, true);
  window.addEventListener("dragover", over, true);
  window.addEventListener(
    "dragleave",
    (e) => {
      if (!e.relatedTarget) highlight(false);
    },
    true,
  );
  window.addEventListener("dragend", () => highlight(false));
  window.addEventListener("blur", () => highlight(false));
  window.addEventListener(
    "drop",
    (e) => {
      highlight(false);
      const d = e.dataTransfer;
      if (!d) return;
      if (busy()) {
        e.preventDefault();
        return;
      }
      const list = files(d);
      if (e.target === input && e.isTrusted && d.files.length) return;
      const uri = (
        d.getData("text/uri-list") || d.getData("text/plain")
      ).trim();
      if (
        !list.length &&
        !types(d).includes("Files") &&
        !types(d).includes("text/uri-list") &&
        !/^(file:|data:image|\/)/i.test(uri) &&
        e.target.matches("input[type=text],textarea")
      )
        return;
      e.preventDefault();
      if (list.length) return upload(list);
      if (/^data:image\/(png|jpeg|webp|gif|bmp|avif);base64,/i.test(uri)) {
        try {
          const bytes = Uint8Array.from(
            atob(uri.slice(uri.indexOf(",") + 1)),
            (x) => x.charCodeAt(0),
          );
          return upload([new File([bytes], tr("拖入圖片"))]);
        } catch {}
      }
      report(
        /^https?:/i.test(uri)
          ? tr("只收到圖片網址。請複製圖片後按 Ctrl+V，或下載圖片再選檔。")
          : tr(
              "瀏覽器沒有收到可讀取的檔案。請按「改用選檔」，或複製圖片後按 Ctrl+V。",
            ),
      );
    },
    true,
  );
  window.addEventListener("paste", (e) => {
    if (busy()) return;
    const list = files(e.clipboardData);
    if (list.length) {
      e.preventDefault();
      upload(list);
    }
  });
}

// Read bytes rather than relying on OS-provided MIME types or file extensions.
export async function decodeImage(file) {
  const data = await file.arrayBuffer();
  const h = new Uint8Array(data, 0, Math.min(32, data.byteLength));
  const s = String.fromCharCode(...h);
  const format =
    h[0] === 255 && h[1] === 216 && h[2] === 255
      ? "jpeg"
      : s.startsWith("\x89PNG\r\n\x1a\n")
        ? "png"
        : s.startsWith("RIFF") && s.slice(8, 12) === "WEBP"
          ? "webp"
          : /^GIF8[79]a/.test(s)
            ? "gif"
            : s.startsWith("BM")
              ? "bmp"
              : s.slice(4, 8) === "ftyp" && /avif|avis/.test(s)
                ? "avif"
                : "";
  if (!format) throw Error("format");
  const blob = new Blob([data], { type: "image/" + format });
  try {
    return await createImageBitmap(blob);
  } catch {
    const img = new Image(),
      url = URL.createObjectURL(blob);
    try {
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
