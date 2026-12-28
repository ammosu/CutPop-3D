import { keys, loadPreset } from "./jelly.js";
const key = "cutpop.settings.v1";
const fields = [
  "aspect",
  "position",
  "theme",
  "showBoard",
  "grid",
  "counter",
  "speed",
  "hold",
  "quality",
  "glide",
  "macro",
  "tilt",
  "orbit",
  "height",
  "spread",
  "sound",
  "volume",
  "chime",
  "material",
  ...keys,
  "format",
  "size",
  "rate",
];
const get = (id) => document.getElementById(id);
// Some options have translated captions instead of explicit values.
const indexed = ["theme", "counter", "sound"];
function read() {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}
export function restore() {
  const data = read();
  for (const id of fields) {
    const el = get(id),
      v = data[id];
    if (indexed.includes(id)) {
      if (Number.isInteger(v) && el.options[v]) el.selectedIndex = v;
    } else if (el.type === "checkbox") {
      if (typeof v === "boolean") el.checked = v;
    } else if (el.type === "range") {
      if (
        typeof v === "string" &&
        v !== "" &&
        Number.isFinite(+v) &&
        +v >= +el.min &&
        +v <= +el.max
      )
        el.value = v;
    } else if ([...el.options].some((opt) => opt.value === v)) el.value = v;
    if (id === "material") loadPreset(el.value);
  }
  if (typeof data.question === "string")
    get("question").value = data.question.slice(0, get("question").maxLength);
  return {
    muted: data.muted === true,
    originalQuestion: typeof data.question !== "string",
  };
}
export function remember(muted, originalQuestion) {
  const data = { muted };
  if (!originalQuestion) data.question = get("question").value;
  for (const id of fields) {
    const el = get(id);
    data[id] = indexed.includes(id)
      ? el.selectedIndex
      : el.type === "checkbox"
        ? el.checked
        : el.value;
  }
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}
export function forget() {
  try {
    localStorage.removeItem(key);
  } catch {}
}
