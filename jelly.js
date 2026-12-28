import * as T from "three";
import { smooth } from "./motion.js";

// Transparency, elasticity, softness, wobble, decay time, gloss, bubbles.
export const presets = {
  jelly: [54, 82, 75, 74, 0.8, 84, true],
  pudding: [12, 48, 89, 45, 0.55, 55, false],
  crystal: [82, 68, 50, 58, 1.05, 98, true],
  solid: [0, 0, 0, 0, 0.3, 0, false],
};
export const keys = [
  "clarity",
  "bounce",
  "softness",
  "wobble",
  "decay",
  "gloss",
  "bubbles",
];
export function loadPreset(id) {
  const get = (k) => document.getElementById(k);
  keys.forEach((key, i) => {
    const input = get(key);
    input[key === "bubbles" ? "checked" : "value"] = presets[id][i];
  });
  get("gelSettings").hidden = id === "solid";
}
export function options() {
  const get = (k) => document.getElementById(k);
  const kind = get("material").value;
  if (kind === "solid") return null;
  const opt = { kind };
  for (const key of keys)
    opt[key] =
      key === "bubbles"
        ? get(key).checked
        : Number(get(key).value) / (key === "decay" ? 1 : 100);
  return opt;
}

// Evaluate independent impulse responses in tile space. No state from earlier frames is needed.
export function strain(cell, axis, t, plan, g) {
  let tilt = 0,
    squash = 0;
  const mid = (cell.lo + cell.hi) * 0.5,
    width = cell.hi - cell.lo;
  for (const a of plan.cuts) {
    if (a.contact > t) break;
    if (a.axis !== axis || t - a.end > g.decay + 0.3) continue;
    const gap = Math.max(0, Math.abs(mid - a.pos) - width * 0.5);
    const age = t - a.end - gap * 0.085;
    const scale = Math.exp(-gap * 2.7) * Math.min(1, Math.sqrt(width / 0.6));
    const side = Math.sign(mid - a.pos);
    if (age < 0) {
      const amount = cell.press / 0.045;
      if (gap < 0.001) {
        squash += amount * g.softness * 0.17;
        tilt += side * amount * g.softness * 0.16;
      }
      continue;
    }
    const f = age / g.decay;
    const env = Math.exp(-4.2 * f) * (1 - smooth(f)) * scale;
    const omega = 18 + 14 * g.bounce + 3 / (width + 0.35);
    const swing = env * Math.sin(omega * age);
    const pull = env * Math.sin(Math.min(Math.PI, age * 28));
    tilt += side * (swing * 0.34 * g.wobble - pull * 0.17 * g.softness);
    squash +=
      env *
      (0.13 * g.softness * Math.cos(omega * age * 1.28) -
        0.19 * g.bounce * Math.sin(omega * age)) *
      smooth(age / 0.025);
  }
  cell.shear = tilt;
  cell.squeeze = squash;
}
export function deform(p, o, t) {
  const g = o.gel;
  if (!g) return;
  const line = (cells, axis) => {
    for (let c of cells) strain(c, axis, t, o.plan, g);
  };
  line(p.X, 0);
  line(p.Z, 1);
  if (p.slices) for (const cells of p.slices) line(cells, p.a.axis);
}

// Subdivide the top and sides as well as the bevel so the surface can buckle.
export function gelGeometry(w, h, d) {
  const r = Math.min(0.105, w * 0.2, d * 0.2, h * 0.32);
  const segments = (v) => (v > 0.85 ? 14 : v > 0.32 ? 7 : 3);
  const geo = new T.BoxGeometry(
    w,
    h,
    d,
    segments(w),
    Math.min(w, d) > 0.32 ? 6 : 3,
    segments(d),
  );
  const pos = geo.getAttribute("position"),
    norm = geo.getAttribute("normal");
  const half = new T.Vector3(w / 2, h / 2, d / 2),
    inner = half.clone().addScalar(-r),
    neg = inner.clone().negate();
  const point = new T.Vector3(),
    base = new T.Vector3(),
    n = new T.Vector3();
  const coords = [];
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i);
    base.copy(point).clamp(neg, inner);
    n.copy(point).sub(base).normalize();
    point.copy(base).addScaledVector(n, r);
    pos.setXYZ(i, point.x, point.y, point.z);
    norm.setXYZ(i, n.x, n.y, n.z);
    coords.push(point.x / w, point.y / h + 0.5, point.z / d);
  }
  geo.setAttribute("localGel", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute(
    "gelForce",
    new T.InstancedBufferAttribute(
      new Float32Array(Math.round(16 / (w * d)) * 4),
      4,
    ),
  );
  return geo;
}
const preamble = `
attribute vec3 localGel;
attribute vec4 gelForce;
varying vec3 gelPoint;
`;
const warp = `
vec3 q=localGel;
float cap=q.y*q.y;
float belly=4.0*q.y*(1.-q.y);
float lean=dot(q.xz,gelForce.xy);
float dent=gelForce.z;
transformed.y+=gelForce.w*cap*(lean-dent*(.28+dot(q.xz,q.xz)));
transformed.xz*=1.+belly*(.07+dent*.46);
transformed.xz+=gelForce.w*gelForce.xy*cap*.48;
gelPoint=transformed;
`;
export function jellyMaterial() {
  const m = new T.MeshPhysicalMaterial({
    vertexColors: true,
    ior: 1.34,
    transmission: 0.5,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.11,
    envMapIntensity: 0.67,
  });
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  const bubbles = { value: 1 };
  function vertex(s) {
    s.vertexShader =
      preamble +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" + warp,
      );
  }
  depth.onBeforeCompile = vertex;
  m.onBeforeCompile = (s) => {
    vertex(s);
    s.vertexShader = s.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
 objectNormal.xz-=gelForce.xy*localGel.y*objectNormal.y;
 objectNormal.xz+=localGel.xz*localGel.y*.19;
 objectNormal=normalize(objectNormal);`,
    );
    s.uniforms.gelBubbles = bubbles;
    s.fragmentShader =
      "varying vec3 gelPoint; uniform float gelBubbles;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 // Tiny refractive rings at two depths under the surface.
 if(gelBubbles>0.0){
 vec2 uv=gelPoint.xz*5.3+vViewPosition.xy*.22;
 vec2 id=floor(uv);
 float seed=fract(sin(dot(id,vec2(36.1,91.7)))*4721.65);
 vec2 v=fract(uv)-.22-.56*fract(vec2(31.2,65.7)*seed);
 float r=length(v);
 float size=.047+.072*seed;
 float aa=max(.01,fwidth(r));
 float rim=1.-smoothstep(.004,aa+.015,abs(r-size));
 float shine=1.-smoothstep(.012,.03+aa,length(v+vec2(size*.4,size*.48)));
 outgoingLight+=gelBubbles*step(.78,seed)*(.15*rim+.34*shine);
 }
 #include <opaque_fragment>`,
      );
  };
  return {
    m,
    depth,
    set(o, t) {
      const g = o.gel;
      if (!g) return;
      const fade = 1 - smooth((t / o.plan.reveal - 0.35) / 0.6);
      m.transmission = Math.max(0.001, g.clarity * (0.16 + 0.84 * fade));
      m.thickness = (o.height ?? 0.52) * 0.85;
      m.roughness = 0.47 - 0.36 * g.gloss;
      m.clearcoat = 0.12 + 0.88 * g.gloss;
      m.clearcoatRoughness = 0.28 - 0.21 * g.gloss;
      bubbles.value = g.bubbles ? fade : 0;
    },
  };
}
