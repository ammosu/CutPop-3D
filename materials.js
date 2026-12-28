import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
function rand(seed = 3491) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function map(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  fn(ctx, w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}
// Procedural studio light cards on a dark cyclorama. No network textures.
export function studio() {
  const w = 512,
    h = 256,
    data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let u = x / w,
        v = y / h,
        i = 4 * (y * w + x);
      let l = 0.045 + 0.14 * v;
      if (v > 0.48 && v < 0.59) l = 0.008;
      if (v > 0.68) l = 0.62;
      if (v > 0.76 && v < 0.86) l = 3.2;
      if (v > 0.42 && v < 0.73 && Math.cos(6 * Math.PI * u + 0.6) > 0.72)
        l = 4.2;
      if (v > 0.52 && v < 0.92 && Math.cos(8 * Math.PI * u) > 0.97) l = 8;
      if (v < 0.42) l = 0.18 + 0.38 * (Math.sin(u * 12) + 1);
      data.set([l * (v < 0.5 ? 1.3 : 1), l, l * (v < 0.5 ? 0.68 : 1.12), 1], i);
    }
  const texture = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.needsUpdate = true;
  return texture;
}
function timber() {
  const rng = rand();
  const grain = map(1536, 1536, (c, w, h) => {
    c.fillStyle = "#d2a675";
    c.fillRect(0, 0, w, h);
    for (let k = 0; k < 12; k++) {
      const sy = k * 128;
      c.save();
      c.beginPath();
      c.rect(0, sy, w, 128);
      c.clip();
      c.fillStyle = "rgba(92,41,9," + (0.02 + 0.21 * rng()) + ")";
      c.fillRect(0, sy, w, 128);
      const phase = rng() * 7,
        amp = 4 + rng() * 14,
        freq = 1 + Math.floor(rng() * 2);
      for (let j = 0; j < 650; j++) {
        let y = sy + rng() * 198 - 35,
          x0 = -80 + rng() * (w + 80),
          range = rng() ** 3 * w + 16;
        if (j < 90) {
          x0 = 0;
          range = w;
        }
        c.strokeStyle =
          rng() > 0.39
            ? "rgba(83,36,14," + rng() * 0.21 + ")"
            : "rgba(255,233,180," + rng() * 0.28 + ")";
        c.lineWidth = 0.2 + rng() ** 4 * 3.5;
        c.beginPath();
        for (let x = x0; x <= x0 + range; x += 7) {
          const f = (6.283185 * x) / w;
          c.lineTo(
            x,
            y +
              amp * Math.sin(freq * f + phase + y * 0.004) +
              6 * Math.cos(f * 3 + phase - y * 0.02) +
              1.8 * Math.sin(7 * f + phase) +
              0.57 * Math.cos(f * 23) +
              rng() * 0.9,
          );
        }
        c.stroke();
      }
      c.fillStyle = "#52240742";
      c.fillRect(0, sy, w, 1.6);
      c.restore();
    }
    for (let j = 0; j < 350; j++) {
      const u = w * (0.1 + 0.8 * rng()),
        v = h * (0.1 + 0.8 * rng());
      c.strokeStyle = "rgba(72,42,10," + (0.02 + 0.095 * rng()) + ")";
      c.lineWidth = rng() * 1.4;
      c.beginPath();
      c.moveTo(u, v);
      c.lineTo(u + (rng() - 0.5) * 500, v + (rng() - 0.5) * 470);
      c.stroke();
    }
  });
  return grain;
}
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  let item = new T.Mesh(geometry, material);
  parent.add(item);
  item.position.set(x, y, z);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}
const mat = (opts) => new T.MeshStandardMaterial(opts);
export function board(root) {
  const scene = new T.Group();
  root.add(scene);
  const grain = timber();
  const wood = mat({
    map: grain,
    bumpMap: grain,
    bumpScale: 0.006,
    roughness: 0.56,
  });
  const slab = mesh(
    scene,
    new RoundedBoxGeometry(5.28, 0.36, 5.28, 6, 0.155),
    wood,
    0,
    -0.18,
  );

  const path = (s, r) => {
    let p = new T.Shape();
    p.moveTo(-s + r, -s);
    p.lineTo(s - r, -s);
    p.quadraticCurveTo(s, -s, s, -s + r);
    p.lineTo(s, s - r);
    p.quadraticCurveTo(s, s, s - r, s);
    p.lineTo(-s + r, s);
    p.quadraticCurveTo(-s, s, -s, s - r);
    p.lineTo(-s, -s + r);
    p.quadraticCurveTo(-s, -s, -s + r, -s);
    return p;
  };
  const rim = path(2.397, 0.148);
  rim.holes.push(path(2.353, 0.104));
  mesh(
    scene,
    new T.ShapeGeometry(rim),
    mat({ map: grain, color: 0x88674f, roughness: 0.65 }),
    0,
    0.001,
  ).rotation.x = -Math.PI / 2;
  const border = path(2.353, 0.104);
  border.holes.push(path(2.343, 0.094));
  mesh(
    scene,
    new T.ShapeGeometry(border),
    mat({ map: grain, color: 0xfff4df, emissive: 0x211710 }),
    0,
    0.002,
  ).rotation.x = -Math.PI / 2;
  const noise = map(512, 512, (c, w, h) => {
    const rng = rand(81);
    let data = c.createImageData(w, h);
    for (let i = 0; i < data.data.length; i += 4) {
      let v = 215 + 40 * rng();
      data.data.set([v, v, v, 255], i);
    }
    c.putImageData(data, 0, 0);
  });
  noise.repeat.set(16, 16);
  let floor = mat({
    map: noise,
    roughness: 0.89,
    bumpMap: noise,
    bumpScale: 0.003,
  });
  const table = mesh(root, new T.PlaneGeometry(130, 130), floor, 0, -0.36);
  table.rotation.x = -Math.PI / 2;
  table.castShadow = false;
  // Contact occlusion below the cutting board.
  const shadow = map(512, 512, (c) => {
    c.shadowColor = "black";
    c.shadowBlur = 32;
    c.fillStyle = "black";
    c.fillRect(56, 56, 400, 400);
    c.fillRect(56, 56, 400, 400);
  });
  shadow.wrapS = shadow.wrapT = T.ClampToEdgeWrapping;
  let soft = mesh(
    scene,
    new T.PlaneGeometry(6.66, 6.66),
    new T.MeshBasicMaterial({
      map: shadow,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
    0,
    -0.357,
  );
  soft.rotation.x = -Math.PI / 2;
  soft.castShadow = false;
  const shade = map(512, 512, (c, w, h) => {
    c.shadowColor = "black";
    c.shadowBlur = 15;
    c.fillStyle = "black";
    c.fillRect(40, 40, 432, 432);
  });
  shade.wrapS = shade.wrapT = T.ClampToEdgeWrapping;
  const contact = mesh(
    root,
    new T.PlaneGeometry(4.74, 4.74),
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      opacity: 0.57,
      depthWrite: false,
    }),
    0,
    0.004,
  );
  contact.rotation.x = -Math.PI / 2;
  contact.castShadow = false;
  const tones = [
    [0xfff2d8, 0x42564e],
    [0x955a43, 0x23242b],
    [0xfffedf, 0xb6c1c4],
  ];
  return (i, sx, sz, showBoard = false) => {
    scene.visible = showBoard;
    table.position.y = showBoard ? -0.36 : 0;
    scene.scale.set(0.24 + 0.76 * sx, 1, 0.24 + 0.76 * sz);
    contact.scale.set(sx, sz, 1);
    wood.color.setHex(tones[i][0]);
    floor.color.setHex(tones[i][1]);
  };
}
// Solid forged blade. Each section tapers from the spine down to the bevel.
export function chef(scene) {
  const group = new T.Group();
  scene.add(group);
  const rng = rand(192);
  const satin = map(1024, 256, (c, w, h) => {
    c.fillStyle = "#dee5ed";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1250; i++) {
      c.fillStyle = rng() > 0.5 ? "#ffffff29" : "#50596b15";
      c.fillRect(
        rng() * w - w * 0.35,
        rng() * h,
        rng() * w * 0.93,
        0.2 + rng() * 0.75,
      );
    }
  });
  const steel = mat({
    color: 0xe3e9ed,
    map: satin,
    roughness: 0.25,
    metalness: 0.91,
    envMapIntensity: 2.6,
    side: T.DoubleSide,
  });
  const edge = mat({
    emissive: 0x90999f,
    color: 0xffffff,
    envMapIntensity: 4,
    roughness: 0.115,
    metalness: 0.94,
    side: T.DoubleSide,
  });
  steel.onBeforeCompile = (shader) => {
    // Long brushed reflections from a pair of strip lights on either side of the worktop.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 vec3 V=normalize(vViewPosition);
 float s=dot(V,normalize(vec3(0.82,0.35,0.41)));
 float light=0.018+0.66*pow(max(0.,1.-abs(s-.45)*6.),2.)+0.19*pow(max(0.,1.-abs(s-.315)*36.),2.);
 outgoingLight=mix(outgoingLight,vec3(.62,.78,.96)*(.05+.49*vMapUv.y+light),.69);
 outgoingLight+=vec3(0.21,0.25,0.30)*(1.-smoothstep(.113,.13,vMapUv.y));
 #include <opaque_fragment>`,
    );
  };
  const sections = [
    [-2.765, 0.765, 0.77],
    [-2.716, 0.538, 0.783],
    [-2.65, 0.375, 0.8],
    [-2.54, 0.196, 0.81],
    [-2.4, 0.082, 0.815],
    [-2.25, 0.022, 0.82],
    [-2.12, 0, 0.825],
    [2.07, 0, 0.86],
    [2.16, 0.014, 0.86],
    [2.18, 0.068, 0.86],
  ];
  const profiles = sections.map(([x, b, s]) => {
    let w = 0.034 * Math.min(1, 0.18 + (x + 2.765) * 2.3),
      h = s - b;
    return [
      [x, b, 0.001],
      [x, b + h * 0.085, w * 0.47],
      [x, b + h * 0.26, w * 0.74],
      [x, s - 0.018 * h, w],
      [x, s, w * 0.59],
      [x, s, -w * 0.59],
      [x, s - 0.018 * h, -w],
      [x, b + h * 0.26, -w * 0.74],
      [x, b + h * 0.085, -w * 0.47],
      [x, b, -0.001],
    ];
  });
  function strip(facets, material) {
    const pos = [],
      uv = [];
    const add = (v) => {
      pos.push(...v);
      uv.push((v[0] + 2.77) / 5, v[1]);
    };
    for (let i = 1; i < profiles.length; i++)
      for (let j of facets) {
        const k = (j + 1) % 10,
          a = profiles[i - 1],
          b = profiles[i];
        for (let v of [a[j], b[j], a[k], b[j], b[k], a[k]]) add(v);
      }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    mesh(group, geo, material);
  }
  strip([1, 2, 6, 7], steel);
  strip([0, 3, 4, 5, 8, 9], edge);
  const metal = mat({ color: 0xc7cbd0, roughness: 0.22, metalness: 0.96 });
  mesh(
    group,
    new RoundedBoxGeometry(0.42, 0.285, 0.225, 5, 0.068),
    metal,
    2.32,
    0.711,
  );
  const grip = mat({
    color: 0x39251e,
    roughness: 0.36,
    metalness: 0.08,
    map: timber(),
  });
  const handle = mesh(
    group,
    new RoundedBoxGeometry(1.93, 0.348, 0.292, 6, 0.122),
    grip,
    3.43,
    0.708,
  );
  for (let x of [2.53, 4.33])
    mesh(
      group,
      new RoundedBoxGeometry(0.095, 0.332, 0.29, 5, 0.046),
      metal,
      x,
      0.708,
    );
  for (let x of [2.79, 3.43, 4.05])
    mesh(
      group,
      new T.CylinderGeometry(0.041, 0.041, 0.298, 20),
      metal,
      x,
      0.708,
    ).rotation.x = Math.PI / 2;
  // Three shallow polished rivet marks near the heel.
  for (let i = 0; i < 3; i++)
    for (let z of [-0.035, 0.035])
      mesh(
        group,
        new T.CylinderGeometry(0.036, 0.036, 0.006, 24),
        metal,
        1.76 + i * 0.114,
        0.692,
        z,
      ).rotation.x = Math.PI / 2;
  return group;
}
