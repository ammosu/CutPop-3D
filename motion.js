// Distances in scene units (one unit is about 5 cm), times in seconds.
export const clamp = (x) => Math.min(1, Math.max(0, x));
export function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const mix = (a, b, f) => a + (b - a) * f;
export const SIDE = 4;
export function schedule(n, speed, hold) {
  const cuts = [];
  let last = 0.12;
  for (let m = 1; m < n; m *= 2)
    for (let axis of [1, 0])
      for (let j = 0; j < m; j++) {
        const step = Math.max(
          0.135,
          ((0.115 + 0.61 / m ** 0.81 + (j === 0 ? 0.32 : 0)) * 100) / speed,
        );
        // Quantize contacts so the frame at the bottom of every stroke is always recorded.
        const end = Math.ceil((last + step) * 30 - 1e-7) / 30;
        const start = last,
          duration = end - start;
        const down = Math.min(0.55, duration * (j === 0 ? 0.485 : 0.45));
        const contact = end - down * 0.59;
        const retract = Math.min(0.22, duration * 0.32);
        const pos = ((j + 0.5) / m - 0.5) * SIDE;
        cuts.push({ m, j, axis, start, end, contact, down, retract, pos });
        last = end;
      }
  const reveal = last + 1.15;
  return { cuts, reveal, duration: reveal + hold, n };
}
export function pose(plan, t, height = 0.52) {
  let { cuts, reveal } = plan;
  let k = cuts.findIndex((a) => a.end > t);
  if (k < 0) k = cuts.length;
  const a = cuts[k],
    prev = cuts[k - 1],
    finish = smooth((t - reveal + 0.66) / 0.72);
  if (!a) {
    const q = smooth((t - prev.end) / 0.48);
    return {
      k,
      finish,
      x: prev.pos,
      z: -9 * smooth((q - 0.35) / 0.65),
      angle: Math.PI / 2,
      pitch: 0.12 * q,
      y: (height + 1.6) * q,
      visible: q < 1,
    };
  }
  const { pos, axis, start, end, contact, down, retract } = a;
  const high = height + (a.j === 0 ? 0.72 : 0.18 + Math.min(0.44, down * 0.97));
  const lift = prev
    ? smooth((t - start - 0.013) / (retract - 0.013))
    : 0.7 + 0.3 * smooth(t / (end - down));
  const travel = prev
    ? smooth((t - start - retract) / (end - down - start - retract))
    : 1;
  const drop = clamp((t - end + down) / down);
  let y = high * lift;
  // Controlled approach followed by a shorter, resistive stroke through the material.
  if (drop > 0)
    y =
      t < contact
        ? mix(high, height, (drop / 0.41) ** 1.8)
        : height * (1 - clamp((t - contact) / (end - contact)) ** 0.89);
  const pitch =
    (0.05 + 0.038 * (a.j === 0)) *
    Math.min(lift, 1 - smooth((drop - 0.4) / 0.6));
  const shift = 0.112 * (1 - smooth(drop));
  const x = mix(prev?.axis ? 0 : (prev?.pos ?? 0), axis ? 0 : pos, travel);
  const z = mix(prev?.axis ? prev.pos : 0, axis ? pos : 0, travel);
  const angle = mix(
    prev?.axis ? 0 : Math.PI / 2,
    axis ? 0 : Math.PI / 2,
    travel,
  );
  return {
    a,
    k,
    finish,
    x: x + Math.cos(angle) * shift * lift,
    z: z - Math.sin(angle) * shift * lift,
    angle,
    y,
    pitch,
    visible: true,
  };
}

// Independent damped contact response. The wedge pushes intact neighbours outward.
// Gaps open from tip to heel. The last term is a damped spring released on withdrawal.
function row(plan, axis, t, p, strength, height, along = 0) {
  const edges = [-2, 2],
    recent = [];
  let current = null;
  for (let cut of plan.cuts) {
    if (cut.contact > t) break;
    if (cut.axis !== axis) continue;
    if (cut.end > t) {
      const penetration = clamp(
        1 - (p.y + (2.12 + along) * Math.tan(p.pitch)) / height,
      );
      if (penetration <= 0) continue;
      current = { cut, penetration };
    }
    edges.push(cut.pos);
    if (t - cut.end < 0.7) recent.push(cut);
  }
  edges.sort((a, b) => a - b);
  const cells = [];
  for (let i = 1; i < edges.length; i++) {
    const lo = edges[i - 1],
      hi = edges[i],
      width = hi - lo,
      mid = (lo + hi) / 2;
    let displacement = 0,
      press = 0,
      rock = 0,
      blend = 1,
      parent = lo;
    let gap = Math.min(0.055, width * 0.12) * strength * (1 - p.finish);
    let g0 = edges.length === 2 ? 0 : gap,
      g1 = g0;
    for (let cut of recent) {
      const age = t - cut.end,
        open = age < 0 ? current.penetration : 1;
      const sgn = Math.sign(mid - cut.pos),
        dist = Math.abs(mid - cut.pos) - width * 0.5;
      const adjacent = dist < 0.001;
      const unit = 2 / cut.m;
      const amp = Math.min(0.13, unit * 0.22) * strength;
      // The metal body of the knife keeps the two halves apart until extraction.
      const u = Math.max(0, age - 0.022);
      const pulse =
        age < 0
          ? smooth(open)
          : Math.exp(-u * 9.8) * (0.68 + 0.32 * Math.cos(28 * u) + 6 * u);
      const edge =
        age < 0 ? 0.03 * Math.sqrt(open) : 0.03 * (1 - smooth(age / 0.09));
      displacement += sgn * Math.max(edge, amp * pulse) * Math.exp(-dist / 1.8);
      if (adjacent) {
        if (age < 0) {
          const f = smooth(open * 1.6);
          if (sgn > 0) g0 *= f;
          else g1 *= f;
          press = 0.045 * Math.sin(Math.PI * open);
          blend = smooth(open * 0.94);
          parent = cut.pos - unit;
        }
        rock += sgn * amp * 0.21 * Math.sin(u * 33) * Math.exp(-u * 14);
      }
    }
    let start = lo + g0 / 2 + displacement,
      end = hi - g1 / 2 + displacement;
    // Resolve contacts in the plane of the board. Limit compression between neighbours.
    const left = cells.at(-1);
    if (left && left.c + left.size * 0.5 > start) {
      const seam = (left.c + left.size * 0.5 + start) * 0.5;
      const min = left.c - left.size * 0.5;
      left.size = seam - min;
      left.c = (seam + min) * 0.5;
      start = seam;
    }
    cells.push({
      lo,
      hi,
      c: (start + end) / 2,
      size: end - start,
      press,
      rock,
      blend,
      parent,
    });
  }
  return cells;
}
export function state(o, t) {
  const height = o.height ?? 0.52,
    strength = o.spread ?? 1;
  const p = pose(o.plan, t, height);
  const rows = (axis, along) =>
    row(
      o.plan,
      axis,
      t,
      p,
      strength,
      height,
      along * (axis ? (o.sx ?? 1) : (o.sz ?? 1)),
    );
  const X = rows(0, 0),
    Z = rows(1, 0);
  const cutting = p.a && t > p.a.contact;
  const slices = cutting
    ? p.a.axis
      ? X.map((x) => rows(1, x.c))
      : Z.map((z) => rows(0, -z.c))
    : null;
  const pixels = slices
    ? slices.reduce((s, line) => s + line.length, 0)
    : X.length * Z.length;
  return { ...p, X, Z, height, slices, pixels };
}
export function eachTile(p, visit) {
  if (!p.slices) {
    for (let z of p.Z) for (let x of p.X) visit(x, z);
  } else if (p.a.axis)
    p.X.forEach((x, i) => {
      for (let z of p.slices[i]) visit(x, z);
    });
  else
    p.Z.forEach((z, i) => {
      for (let x of p.slices[i]) visit(x, z);
    });
}
