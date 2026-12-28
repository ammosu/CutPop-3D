import { deform, gelGeometry, jellyMaterial } from "./jelly.js";
import { t as tr } from "./language.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { board, chef, mesh, studio } from "./materials.js";
import { state, smooth, eachTile } from "./motion.js";
let world;
const obj = new T.Object3D(),
  rgb = new T.Color();
function create() {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const gl = renderer.getContext();
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 9 / 16, 0.1, 100);
  scene.environment = studio();
  scene.environmentIntensity = 0.29;
  const key = new T.DirectionalLight(0xfff6ef, 1.88);
  key.position.set(-3.7, 8, -2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    top: 4.8,
    left: -4.8,
    right: 4.8,
    bottom: -4.8,
    near: 0.1,
    far: 18,
  });
  key.shadow.normalBias = 0.004;
  key.shadow.bias = -0.00012;
  key.shadow.radius = 5;
  scene.add(key);
  const fill = new T.DirectionalLight(0xc3daff, 0.61);
  fill.position.set(5, 3, 1);
  scene.add(fill);
  const surface = board(scene),
    knife = chef(scene);
  const material = new T.MeshStandardMaterial({
    roughness: 0.39,
    metalness: 0.008,
    vertexColors: true,
  });
  const gel = jellyMaterial();
  let soft = false;
  const batches = new Map();
  function bucket(w, d, height) {
    const id = w * 1024 + d;
    if (batches.has(id)) return batches.get(id);
    const r = Math.min(0.049, w * 0.122, d * 0.122);
    const geo = soft
      ? gelGeometry(w, height, d)
      : new RoundedBoxGeometry(w, height, d, Math.min(w, d) <= 0.25 ? 1 : 3, r);
    // Local contact occlusion graduates from the top bevel down to the board.
    const positions = geo.getAttribute("position");
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const f = 0.39 + 0.61 * (positions.getY(i) / height + 0.5) ** 0.66;
      colors.push(f, f, f);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const b = new T.InstancedMesh(
      geo,
      soft ? gel.m : material,
      Math.round(16 / (w * d)),
    );
    if (soft) b.customDepthMaterial = gel.depth;
    b.frustumCulled = false;
    b.castShadow = b.receiveShadow = true;
    b.count = 0;
    scene.add(b);
    batches.set(id, b);
    return b;
  }
  const photo = mesh(
    scene,
    new T.PlaneGeometry(4, 4),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    0,
    0.523,
  );
  photo.rotation.x = -Math.PI / 2;
  photo.castShadow = false;
  let oldImage, oldHeight;
  const colorsByRegion = new Map();
  function regionColor(o, x, z, w, d) {
    const key = (x + 2) * 1e7 + (z + 2) * 1e5 + w * 100 + d;
    let color = colorsByRegion.get(key);
    if (!color) {
      color = new T.Color(o.color((x + 2) / 4, (z + 2) / 4, w / 4, d / 4));
      colorsByRegion.set(key, color);
    }
    return color;
  }
  return (ctx, t, o, alpha = 1) => {
    if (gl.isContextLost()) throw Error(tr("WebGL 2 連線已中斷，請稍後重試。"));
    const p = state(o, t),
      { height, X, Z, finish } = p;
    deform(p, o, t);
    gel.set(o, t);
    if (height !== oldHeight || soft !== !!o.gel) {
      soft = !!o.gel;
      for (let b of batches.values()) {
        scene.remove(b);
        b.geometry.dispose();
        b.dispose();
      }
      batches.clear();
      oldHeight = height;
    }
    if (renderer.domElement.width !== ctx.canvas.width)
      renderer.setSize(ctx.canvas.width, ctx.canvas.height, false);
    const { sx = 1, sz = 1 } = o;
    surface(o.theme, sx, sz, o.showBoard);
    knife.scale.set(1, 1, Math.min(sx, sz));
    photo.scale.set(sx, sz, 1);
    knife.visible = p.visible;
    knife.rotation.set(0, p.angle, p.pitch, "YXZ");
    knife.position.set(
      p.x * sx,
      p.y + 2.12 * Math.sin(p.pitch),
      p.z * (p.visible && !p.a ? 1 : sz),
    );
    const progress = Math.min(1, t / o.plan.reveal);
    const swing = o.glide ? Math.sin(progress * Math.PI * 2) : 0;
    const yaw = (o.orbit ?? 12) + 6 * swing;
    const orbit = ((yaw * Math.PI) / 180) * (1 - finish);
    const cut = o.plan.cuts[0];
    const close = o.macro
      ? 1 -
        smooth(
          (t - cut.end - 0.07) /
            Math.max(0.5, o.plan.cuts[1].end - cut.end - 0.08),
        )
      : 0;
    let tilt =
      ((((o.tilt ?? 36) + 3 * swing) * (1 - finish) + finish) * Math.PI) / 180;
    let dist =
      (5.96 + 0.055 * Math.abs(yaw)) * (1 - finish) +
      (4.8 + 0.82 * sx) * finish;
    tilt += (Math.PI * 0.291 - tilt) * close;
    dist *= 1 - (1 - finish) * 0.1 * (1 - sx);
    dist += (4.24 - dist) * close;
    if (o.wide) {
      camera.setViewOffset(960, 540, -164, 0, 960, 540);
      dist =
        (6.55 + 0.025 * Math.abs(yaw) - 0.65 * close) * (1 - finish) +
        (o.showBoard ? 5.95 : 5.05) * finish;
    } else {
      camera.aspect = 9 / 16;
      camera.clearViewOffset();
      dist /= camera.aspect;
    }
    dist /= 2 * Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(
      Math.sin(orbit) * Math.sin(tilt) * dist,
      height * 0.45 + Math.cos(tilt) * dist,
      Math.cos(orbit) * Math.sin(tilt) * dist,
    );
    camera.lookAt(0, height * 0.45, 0);
    if (oldImage !== o.im) colorsByRegion.clear();
    for (let b of batches.values()) b.count = 0;

    eachTile(p, (x, z) => {
      const w = x.hi - x.lo,
        d = z.hi - z.lo;
      const b = bucket(w, d, height),
        index = b.count++;
      let h = height * (1 - x.press - z.press);
      if (soft) {
        const strength = 1 - finish;
        const press =
          Math.max(-0.19, Math.min(0.26, x.squeeze + z.squeeze)) * strength;
        const dx = x.shear * strength * Math.min(1, (w * sx) / height);
        const dz = z.shear * strength * Math.min(1, (d * sz) / height);
        b.geometry
          .getAttribute("gelForce")
          .setXYZW(index, dx, dz, press, height);
        h *= 1 - press * 0.35;
      }
      obj.scale.set((sx * x.size) / w, h / height, (sz * z.size) / d);
      obj.rotation.set(z.rock, 0, -x.rock);
      obj.position.set(
        x.c * sx,
        h * 0.5 + (Math.abs(z.rock) * d + Math.abs(x.rock) * w) * 0.5,
        z.c * sz,
      );
      obj.updateMatrix();
      b.setMatrixAt(index, obj.matrix);
      rgb.copy(regionColor(o, x.lo, z.lo, w, d));
      if (x.blend < 1 || z.blend < 1) {
        const parentW = x.blend < 1 ? w * 2 : w,
          parentD = z.blend < 1 ? d * 2 : d;
        const old = regionColor(o, x.parent, z.parent, parentW, parentD);
        rgb.lerp(old, 1 - x.blend * z.blend);
      }
      b.setColorAt(index, rgb);
    });
    for (let b of batches.values()) {
      b.visible = b.count > 0;
      if (b.visible) {
        if (soft) b.geometry.getAttribute("gelForce").needsUpdate = true;
        b.instanceMatrix.needsUpdate = true;
        b.instanceColor.needsUpdate = true;
      }
    }
    if (oldImage !== o.im) {
      oldImage = o.im;
      photo.material.map?.dispose();
      const texture = new T.CanvasTexture(o.im);
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 8;
      photo.material.map = texture;
      photo.material.needsUpdate = true;
    }
    photo.position.y = height + 0.002;
    photo.visible = finish > 0;
    photo.material.opacity = smooth((finish - 0.12) / 0.83);
    renderer.render(scene, camera);
    ctx.globalAlpha = alpha;
    ctx.drawImage(
      renderer.domElement,
      0,
      0,
      o.wide ? 960 : 540,
      o.wide ? 540 : 960,
    );
    ctx.globalAlpha = 1;
    return p;
  };
}
export function frame(ctx, t, o, alpha) {
  world ??= create();
  return world(ctx, t, o, alpha);
}
