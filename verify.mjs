import { state, eachTile, pose, schedule } from "./motion.js";
import assert from "node:assert/strict";
const stats = {
  cases: 0,
  frames: 0,
  tiles: 0,
  maxEdge: 0,
  minWidth: 10,
  minClearance: 10,
};
const near = (v, w, eps = 1e-6) =>
  assert(Math.abs(v - w) < eps, `${v} vs ${w}`);
for (let n of [16, 32, 64])
  for (let speed of [50, 75, 100, 135, 180])
    for (let spread of [0.5, 1, 1.55])
      for (let height of [0.25, 0.52, 0.75]) {
        const o = { n, speed, height, spread, plan: schedule(n, speed, 2.5) };
        stats.cases++;
        assert.equal(o.plan.cuts.length, 2 * n - 2);
        let count = 1;
        for (let [i, a] of o.plan.cuts.entries()) {
          const bottom = state(o, a.end);
          near(bottom.y, 0);
          near(bottom.pitch, 0);
          near(bottom.angle, a.axis === 1 ? 0 : Math.PI / 2);
          near(a.axis ? bottom.z : bottom.x, a.pos);
          near(a.end * 30, Math.round(a.end * 30));
          assert.equal(bottom.k, i + 1);
          assert(bottom.pixels > count);
          count = bottom.pixels;
          const check = (line) => {
            let prev = -5;
            for (let cell of line) {
              assert(cell.size > 0);
              const low = cell.c - cell.size / 2,
                high = cell.c + cell.size / 2;
              assert(low >= prev - 1e-7, "overlap");
              stats.maxEdge = Math.max(stats.maxEdge, -low, high);
              stats.minWidth = Math.min(stats.minWidth, cell.size);
              prev = high;
            }
          };
          for (let t of [
            a.contact - 0.001,
            (a.contact + a.end) / 2,
            a.end,
            a.end + 0.023,
            a.end + 0.044,
          ]) {
            const p = state(o, t);
            stats.frames++;
            check(p.X);
            check(p.Z);
            if (p.slices) for (let line of p.slices) check(line);
            let area = 0,
              observed = 0;
            eachTile(p, (x, z) => {
              area += (x.hi - x.lo) * (z.hi - z.lo);
              observed++;
            });
            near(area, 16);
            assert.equal(p.pixels, observed);
            stats.tiles += observed;
          }
          for (let u = 0; u <= 100; u++) {
            const t = a.start + ((a.end - a.start) * u) / 100,
              p = pose(o.plan, t, height);
            assert(p.y >= -1e-6);
            if (i > 0 && t > a.start + a.retract && t < a.end - a.down)
              stats.minClearance = Math.min(stats.minClearance, p.y - height);
          }
        }
        assert.equal(count, n * n);
        const end = state(o, o.plan.duration);
        assert(!end.visible);
        near(end.finish, 1);
      }
assert(stats.maxEdge < 2.34);
assert(stats.minClearance > 0.1);
console.log(stats);
