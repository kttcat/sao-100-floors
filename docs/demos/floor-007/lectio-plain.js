// lectio-plain.js — 萊克西奧：平原台地上的圓形都城（圓心 255,-150，地面 y=9）。
// 三圈房屋繞著轉移門廣場，十字大街對準四座城門，斜向四條小巷補通；牆外接平原路（西）與縱貫路（南）。
// 前半是純資料（碰撞、可達性測試共用），buildLectio 才用到 Three。
import { LECTIO_CORE } from './east-plain.js';

const { x: CX, z: CZ, y: CY } = LECTIO_CORE;
const TAU = Math.PI * 2;
function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const polar = (r, a) => [CX + Math.cos(a) * r, CZ + Math.sin(a) * r];
const facing = (a) => Math.atan2(-Math.cos(a), -Math.sin(a)); // 正面朝圓心

export const LECTIO_CITY = {
  name: 'Lectio', name_zh: '萊克西奧', x: CX, z: CZ, y: CY, plazaR: 14, wallR: 48.4, wallH: 4.6, gateHalf: 4.1,
  portal: { x: CX, z: CZ, landing: [CX, CZ + 9] }, // 全層唯一轉移門，位在圓心
};
const RINGS = [ // 內圈高、外圈低，天際線向中心收
  { r: 20.6, d: 6.4, w: [5.6, 7.2], floors: [2, 3], main: 3.6, lane: 1.7 },
  { r: 31.4, d: 6.8, w: [6.0, 8.2], floors: [2, 2], main: 3.6, lane: 1.6 },
  { r: 41.6, d: 6.0, w: [6.4, 9.0], floors: [1, 2], main: 3.8, lane: 1.5 },
];
export const LECTIO_TOWER = (() => { const [x, z] = polar(17.6, -Math.PI / 4); return { x, z, half: 2.5, h: 27 }; })(); // 東北鐘塔：平原路上第一個看到的地標
export const LECTIO_BUILDINGS = (() => {
  const rng = mulberry(20261230), out = [];
  RINGS.forEach((ring, ri) => {
    for (let q = 0; q < 8; q++) { // 八個街廓：主街、小巷交替夾住
      const a0 = q * TAU / 8, m0 = q % 2 ? ring.lane : ring.main, m1 = q % 2 ? ring.main : ring.lane;
      const from = a0 + Math.asin(m0 / (ring.r - ring.d / 2)), to = a0 + TAU / 8 - Math.asin(m1 / (ring.r - ring.d / 2));
      const arc = (to - from) * (ring.r - ring.d / 2), n = Math.max(1, Math.round(arc / ((ring.w[0] + ring.w[1]) / 2 + .25)));
      const cut = Array.from({ length: n }, () => .82 + rng() * .36), sum = cut.reduce((p, v) => p + v, 0);
      let a = from;
      for (const c of cut) {
        const da = (to - from) * c / sum, mid = a + da / 2; a += da;
        const w = 2 * (ring.r - ring.d / 2) * Math.tan(da / 2) - .12, [x, z] = polar(ring.r, mid);
        if (Math.hypot(x - LECTIO_TOWER.x, z - LECTIO_TOWER.z) < 6.4) { rng(); rng(); rng(); continue; } // 讓給鐘塔
        const floors = ring.floors[0] + Math.floor(rng() * (ring.floors[1] - ring.floors[0] + 1)), k = rng();
        out.push({ x, z, a: mid, ry: facing(mid), w, d: ring.d * (.9 + rng() * .1), floors, h: floors * 2.9 + .5, ring: ri,
          roof: ri === 0 && k > .8 ? 'dome' : k < .26 ? 'flat' : 'tile' });
      }
    }
  });
  return out;
})();
// 城牆：每段一塊，四門留口
export const LECTIO_WALLS = (() => {
  const out = [], n = 72, r = LECTIO_CITY.wallR, seg = TAU * r / n;
  for (let i = 0; i < n; i++) {
    const a = (i + .5) / n * TAU, [x, z] = polar(r, a);
    const off = Math.min(Math.abs(x - CX), Math.abs(z - CZ)); // 離最近大街軸線
    if (off < LECTIO_CITY.gateHalf + 1.3) continue;
    out.push({ x, z, ry: facing(a), w: seg + .16, d: 1.3 });
  }
  return out;
})();
export const LECTIO_GATES = [0, 1, 2, 3].map((q) => { const a = q * Math.PI / 2, [x, z] = polar(LECTIO_CITY.wallR, a); return { x, z, a, ry: facing(a), dir: ['E', 'S', 'W', 'N'][q] }; });
export const LECTIO_GATE_TOWERS = LECTIO_GATES.flatMap((g) => [-1, 1].map((s) => ({
  x: g.x - Math.sin(g.a) * s * (LECTIO_CITY.gateHalf + 1.9), z: g.z + Math.cos(g.a) * s * (LECTIO_CITY.gateHalf + 1.9), ry: g.ry, half: 1.9 })));
export const LECTIO_STALLS = [.32, .68, 1.32, 2.32, 2.68, 3.32, 3.68].map((q) => { // 廣場外緣攤位，東北留給鐘塔
  const a = q * Math.PI / 2, [x, z] = polar(12.4, a); return { x, z, ry: facing(a), a }; });
export const LECTIO_WINDMILLS = [[166, -167, .2], [163.5, -150, 1.1], [166, -133, .6]].map(([x, z, phase]) => ({ x, z, phase, r: 2.9 })); // 風車台：城西河岸，順河谷迎海風
export const LECTIO_COLLIDERS = [
  ...LECTIO_BUILDINGS.map((b) => ({ x: b.x, z: b.z, hw: b.w / 2 + .1, hd: b.d / 2 + .15, ry: b.ry })),
  ...LECTIO_WALLS.map((b) => ({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, ry: b.ry })),
  ...LECTIO_GATE_TOWERS.map((b) => ({ x: b.x, z: b.z, hw: b.half, hd: b.half, ry: b.ry })),
  ...LECTIO_STALLS.map((b) => ({ x: b.x, z: b.z, hw: 1.5, hd: .8, ry: b.ry })),
  ...LECTIO_WINDMILLS.map((b) => ({ x: b.x, z: b.z, hw: b.r, hd: b.r, ry: 0 })),
  { x: LECTIO_TOWER.x, z: LECTIO_TOWER.z, hw: LECTIO_TOWER.half + .2, hd: LECTIO_TOWER.half + .2, ry: 0 },
  { x: CX - 1.9, z: CZ, hw: .5, hd: .5, ry: 0 }, { x: CX + 1.9, z: CZ, hw: .5, hd: .5, ry: 0 }, // 轉移門柱
];

export function buildLectio(THREE, scene, { mat = {}, buildPortal, surfaceAt, eco = false }) {
  const group = new THREE.Group(); group.name = 'lectio-city'; scene.add(group);
  const rng = mulberry(20261231), pick = (a) => a[Math.floor(rng() * a.length)];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const im = (geo, material, items, { shadow = true } = {}) => {
    if (!items.length) return null;
    const m = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((it, i) => {
      dummy.position.set(...it.p); dummy.rotation.order = 'YXZ'; dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); dummy.scale.set(...(it.s || [1, 1, 1]));
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      if (it.c !== undefined) m.setColorAt(i, col.set(it.c));
    });
    m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m;
  };
  const at = (b, ox, y, oz) => [b.x + ox * Math.cos(b.ry) + oz * Math.sin(b.ry), CY + y, b.z - ox * Math.sin(b.ry) + oz * Math.cos(b.ry)];
  const box = [], tiles = [], domes = [], glow = [], shut = [], plants = [], cyl = [], cones = [], dark = [];
  const WALL = [0xebe7df, 0xe8e3d8, 0xebe6da, 0xe4dccb, 0xe9e0d2], TILE = [0xb9603f, 0xc4704a, 0xa9553a, 0xcb7f57], SHUT = [0x2f6f86, 0x2456a6, 0x4b7a5a, 0x7a4b34];

  // ── 地面鋪石：廣場同心環、十字大街、環街 ──
  {
    const P = [], C = [], I = [];
    const ring = (r0, r1, a0, a1, y, hex, n) => {
      const base = P.length / 3; col.set(hex);
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; for (const r of [r0, r1]) { P.push(CX + Math.cos(a) * r, CY + y, CZ + Math.sin(a) * r); C.push(col.r, col.g, col.b); } }
      for (let i = 0; i < n; i++) { const q = base + i * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    };
    const quad = (r0, r1, a, half, y, hex) => { // 徑向街面
      const base = P.length / 3; col.set(hex); const c = Math.cos(a), s = Math.sin(a);
      for (const [r, t] of [[r0, -half], [r1, -half], [r0, half], [r1, half]]) { P.push(CX + c * r - s * t, CY + y, CZ + s * r + c * t); C.push(col.r, col.g, col.b); }
      I.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    };
    ring(0, 47.6, 0, TAU, .03, 0xd2cbbb, 96);
    [[13.2, 16.6, 0xbdb5a4], [9.6, 13.2, 0xe8e0cf], [8.9, 9.6, 0x9c6b4d], [3.4, 8.9, 0xebe5d8], [0, 3.4, 0xd6cebc]].forEach(([a, b, h]) => ring(a, b, 0, TAU, .05, h, 72));
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = i % 4 ? (i % 2 ? .035 : .06) : .1; ring(3.6, i % 4 ? 7.6 : 8.7, a - w, a + w, .065, i % 4 ? 0xb58a63 : 0x2f6f86, 1); } // 羅盤紋：四長芒指城門
    for (const r of [25.9, 36.7]) ring(r - 1.9, r + 1.9, 0, TAU, .045, 0xdcd5c6, 96);
    for (let q = 0; q < 4; q++) { quad(13, 51.5, q * TAU / 4, 3.1, .055, 0xe4ddce); quad(13, 47, q * TAU / 4 + TAU / 8, 1.3, .05, 0xd8d0c0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const paving = std(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: .88 });
    paving.onBeforeCompile = (s) => { // 鋪石縫：極座標磚格，遠處淡出免閃爍
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPave;').replace('#include <project_vertex>', '#include <project_vertex>\nvPave = transformed;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPave;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vPave.xz - vec2(${CX.toFixed(1)}, ${CZ.toFixed(1)}); float r = length(q), row = floor(r / 0.62);
          float cells = max(6.0, floor(row * 0.62 * 6.2832 / 1.05)), u = (atan(q.y, q.x) / 6.2832 + 0.5) * cells + mod(row, 2.0) * 0.5;
          vec2 f = vec2(fract(u), fract(r / 0.62)); float tone = fract(sin(dot(vec2(floor(u), row), vec2(12.9898, 78.233))) * 43758.5453);
          float joint = min(min(f.x, 1.0 - f.x) * 1.05, min(f.y, 1.0 - f.y) * 0.62), fade = 1.0 - smoothstep(14.0, 46.0, distance(cameraPosition, vPave));
          diffuseColor.rgb *= 1.0 + ((tone - 0.5) * 0.16 - 0.24 * (1.0 - smoothstep(0.012, 0.05, joint))) * fade; }`);
    };
    const m = new THREE.Mesh(g, paving); m.receiveShadow = true; m.name = 'lectio-paving'; group.add(m);
  }

  // ── 房屋：石腳、粉牆、樓層線、瓦頂／平頂／圓頂 ──
  for (const b of LECTIO_BUILDINGS) {
    const wall = pick(WALL), sh = pick(SHUT), top = b.h;
    box.push({ p: at(b, 0, top / 2 - .2, 0), ry: b.ry, s: [b.w, top + .4, b.d], c: wall }, { p: at(b, 0, .32, 0), ry: b.ry, s: [b.w + .14, .74, b.d + .14], c: 0xbfb8a8 });
    for (let f = 1; f < b.floors; f++) box.push({ p: at(b, 0, f * 2.9 + .28, 0), ry: b.ry, s: [b.w + .1, .16, b.d + .16], c: 0xdbd4c5 });
    box.push({ p: at(b, 0, top + .02, 0), ry: b.ry, s: [b.w + .36, .26, b.d + .5], c: 0xe6e0d2 });
    if (b.roof === 'tile') { tiles.push({ p: at(b, 0, top + .14, 0), ry: b.ry, s: [b.w + .5, 1.25 + rng() * .5, b.d + .8], c: pick(TILE) }); if (rng() < .6) box.push({ p: at(b, b.w * (rng() - .5) * .6, top + 1.25, -b.d * .18), ry: b.ry, s: [.7, 1.7, .7], c: wall }); }
    else if (b.roof === 'dome') { const r = Math.min(b.w, b.d) * .42; cyl.push({ p: at(b, 0, top + .5, 0), s: [r * 1.06, 1, r * 1.06], c: wall }); domes.push({ p: at(b, 0, top + .95, 0), s: [r, r * .95, r], c: 0x2456a6 }); }
    else for (const [ox, oz, w, d] of [[0, b.d / 2 - .1, b.w, .22], [0, -b.d / 2 + .1, b.w, .22], [b.w / 2 - .1, 0, .22, b.d], [-b.w / 2 + .1, 0, .22, b.d]]) box.push({ p: at(b, ox, top + .42, oz), ry: b.ry, s: [w, .62, d], c: wall });
    const cols = Math.max(2, Math.round(b.w / 2.5)), door = Math.floor(rng() * cols);
    for (const side of [1, -1]) for (let f = 0; f < b.floors; f++) for (let c = 0; c < cols; c++) { // 正面朝圓心，背面朝環街，兩面都有生活痕跡
      const ox = ((c + .5) / cols - .5) * b.w * .92, oz = side * (b.d / 2 + .03), y = f * 2.9 + 1.75, ry = b.ry + (side < 0 ? Math.PI : 0);
      if (f === 0 && c === door) { dark.push({ p: at(b, ox, 1.14, oz), ry, s: [1.15, 2.2, 1], c: sh }); box.push({ p: at(b, ox, .12, side * (b.d / 2 + .3)), ry: b.ry, s: [1.7, .22, .7], c: 0xcfc8b8 }); continue; }
      if (rng() < .1) continue;
      glow.push({ p: at(b, ox, y, oz), ry, s: [.82, 1.18, 1] });
      for (const s of [-1, 1]) shut.push({ p: at(b, ox + s * .62, y, oz + side * .01), ry, s: [.4, 1.24, 1], c: sh });
      if (rng() < .3) { box.push({ p: at(b, ox, y - .74, side * (b.d / 2 + .16)), ry: b.ry, s: [1.05, .2, .28], c: 0x9a6b45 }); plants.push({ p: at(b, ox, y - .54, side * (b.d / 2 + .18)), s: [.52, .24, .2], c: pick([0xc94f7c, 0xd96a8a, 0x7fa35c, 0xe0a04a]) }); }
    }
    if (b.ring === 0 || rng() < .25) box.push({ p: at(b, ((door + .5) / cols - .5) * b.w * .92, 2.62, b.d / 2 + .75), ry: b.ry, rx: .34, s: [2.2, .07, 1.5], c: pick([0xc96f3b, 0x2e7d86, 0xe0cda2]) });
    if (rng() < .5) plants.push({ p: at(b, b.w * .4, .8, b.d / 2 + .35), s: [.42, .8 + rng() * .9, .3], c: pick([0xc94f7c, 0xb83a5e, 0x6f8f4e]) }); // 牆角九重葛
  }

  // ── 城牆、垛口、四門 ──
  for (const w of LECTIO_WALLS) {
    box.push({ p: [w.x, CY + LECTIO_CITY.wallH / 2 - .6, w.z], ry: w.ry, s: [w.w, LECTIO_CITY.wallH + 1.2, w.d], c: pick([0xd8d3c6, 0xcfc9bb, 0xe0dbcf]) }, { p: [w.x, CY + LECTIO_CITY.wallH + .08, w.z], ry: w.ry, s: [w.w, .22, w.d + .4], c: 0xebe7df });
    for (const s of [-.25, .25]) box.push({ p: at(w, s * w.w, LECTIO_CITY.wallH + .6, .45), ry: w.ry, s: [w.w * .28, .9, .45], c: 0xdcd7ca });
  }
  for (const t of LECTIO_GATE_TOWERS) {
    box.push({ p: [t.x, CY + 3.6, t.z], ry: t.ry, s: [3.8, 8.8, 3.8], c: 0xe0dbcf }, { p: [t.x, CY + 8.1, t.z], ry: t.ry, s: [4.4, .5, 4.4], c: 0xe6e0d2 });
    cones.push({ p: [t.x, CY + 9.65, t.z], ry: t.ry + Math.PI / 4, s: [3.15, 2.7, 3.15], c: 0xb9603f });
    glow.push({ p: at(t, 0, 5.6, 1.93), ry: t.ry, s: [.7, 1.3, 1] }, { p: at(t, 0, 5.6, -1.93), ry: t.ry + Math.PI, s: [.7, 1.3, 1] });
  }
  for (const g of LECTIO_GATES) { // 門楣與拱：淨高 5m，門洞淨寬 8.2m
    const G = { ...g };
    box.push({ p: at(G, 0, 6.5, 0), ry: g.ry, s: [8.4, 1.7, 1.7], c: 0xe4dfd3 }, { p: at(G, 0, 7.45, 0), ry: g.ry, s: [8.6, .26, 2.1], c: 0xe6e0d2 });
    for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; box.push({ p: at(G, Math.cos(a) * 3.85, 3.3 + Math.sin(a) * 2.4, 0), ry: g.ry, rz: a - Math.PI / 2, s: [1.6, .62, 1.75], c: i === 4 ? 0x2f6f86 : 0xebe7df }); }
    for (const s of [-1, 1]) { box.push({ p: at(G, s * 2.9, 4.9, 1.05), ry: g.ry, s: [1, 2.4, .06], c: 0x2f6f86 }, { p: at(G, s * 2.9, 4.9, -1.05), ry: g.ry, s: [1, 2.4, .06], c: 0x2f6f86 }); }
  }

  // ── 鐘塔：全平原最高點，鐘室四面開口 ──
  {
    const T = { ...LECTIO_TOWER, ry: 0 };
    box.push({ p: at(T, 0, 9.4, 0), s: [5, 19.6, 5], c: 0xf2e8d2 }, { p: at(T, 0, 1, 0), s: [5.7, 2.4, 5.7], c: 0xbfb8a8 });
    for (const y of [7, 13, 19.2]) box.push({ p: at(T, 0, y, 0), s: [5.5, .36, 5.5], c: 0xdccdaa });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box.push({ p: at(T, x * 2, 21.1, z * 2), s: [.95, 3.6, .95], c: 0xf2e8d2 });
    box.push({ p: at(T, 0, 23.1, 0), s: [5.5, .5, 5.5], c: 0xe6e0d2 });
    cones.push({ p: at(T, 0, 25.1, 0), ry: Math.PI / 4, s: [3.85, 3.6, 3.85], c: 0x2456a6 }); cyl.push({ p: at(T, 0, 27.4, 0), s: [.09, 1.4, .09], c: 0xd9a441 });
    cyl.push({ p: at(T, 0, 21.2, 0), s: [.75, 1.3, .75], c: 0xa9803e });
    for (let q = 0; q < 4; q++) { const ry = q * Math.PI / 2, B = { ...T, ry }; glow.push({ p: at(B, 0, 16.2, 2.53), ry, s: [2.3, 2.3, 1] }, { p: at(B, 0, 10, 2.53), ry, s: [.8, 1.7, 1] }, { p: at(B, 0, 4.4, 2.53), ry, s: [.8, 1.7, 1] }); }
  }

  // ── 廣場：攤棚、街燈、花壇、長椅、水井 ──
  for (const s of LECTIO_STALLS) {
    box.push({ p: at(s, 0, .5, 0), ry: s.ry, s: [2.8, 1, 1.3], c: 0x9a7a54 }, { p: at(s, 0, 2.4, .1), ry: s.ry, rx: .16, s: [3.3, .1, 2.2], c: pick([0xc96f3b, 0x2e7d86, 0xe0cda2, 0xc94f7c]) });
    for (const x of [-1.45, 1.45]) box.push({ p: at(s, x, 1.2, .85), ry: s.ry, s: [.1, 2.4, .1], c: 0x6e5638 }, { p: at(s, x, 1.25, -.6), ry: s.ry, s: [.1, 2.5, .1], c: 0x6e5638 });
    for (let i = 0; i < 5; i++) plants.push({ p: at(s, -1 + i * .5, 1.12, .1), s: [.24, .2, .3], c: pick([0xd98b2f, 0xb83a5e, 0x7fa35c, 0xe5c76a]) });
  }
  const lamps = [];
  for (let i = 0; i < 12; i++) lamps.push(polar(9.3, (i + .5) / 12 * TAU));
  for (let q = 0; q < 4; q++) for (const r of [28, 38.6, 54]) for (const s of [-1, 1]) { const a = q * TAU / 4; lamps.push([CX + Math.cos(a) * r - Math.sin(a) * s * 3.3, CZ + Math.sin(a) * r + Math.cos(a) * s * 3.3]); }
  const bulbs = lamps.map(([x, z]) => { const y = surfaceAt ? surfaceAt(x, z) : CY; cyl.push({ p: [x, y + 1.7, z], s: [.07, 3.4, .07], c: 0x3a3f46 }); return { p: [x, y + 3.5, z], s: [.24, .3, .24] }; });
  const cypress = [];
  for (let i = 0; i < 8; i++) { const [x, z] = polar(8.1, (i + .5) / 8 * TAU); cyl.push({ p: [x, CY + .3, z], s: [.95, .6, .95], c: 0xe4dfd3 }); cypress.push({ p: [x, CY + 2.5, z], s: [.62, 3.9, .62], c: 0x3f6142 }); }

  const unit = new THREE.BoxGeometry(1, 1, 1), white = () => std(0xffffff);
  im(unit, white(), box);
  const prism = new THREE.BufferGeometry(); { // 兩坡瓦頂：單位稜柱，屋脊沿寬度
    const v = [[-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 1, 0], [.5, 0, -.5], [-.5, 0, -.5]], f = [[0, 1, 2], [0, 2, 3], [4, 5, 3], [4, 3, 2], [1, 4, 2], [5, 0, 3]];
    prism.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3)); prism.computeVertexNormals(); }
  im(prism, std(0xffffff, { roughness: .82 }), tiles);
  im(new THREE.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI / 2), std(0xffffff, { roughness: .5 }), domes);
  im(new THREE.ConeGeometry(1, 1, 4), std(0xffffff, { roughness: .82 }), cones);
  im(new THREE.CylinderGeometry(1, 1, 1, 12), white(), cyl);
  im(new THREE.PlaneGeometry(1, 1), mat.windowGlow || std(0xffd9a0, { emissive: 0xffb36b, emissiveIntensity: .8 }), glow, { shadow: false });
  im(new THREE.PlaneGeometry(1, 1), white(), [...shut, ...dark], { shadow: false });
  im(new THREE.IcosahedronGeometry(1, 1), std(0xffffff, { flatShading: true }), plants, { shadow: false });
  im(new THREE.LatheGeometry([[0, -.5], [.6, -.46], [1, -.2], [.86, .08], [.5, .32], [0, .55]].map(([r, y]) => new THREE.Vector2(r, y)), 9), white(), cypress);
  im(new THREE.SphereGeometry(1, 8, 6), mat.windowGlow || std(0xffe2a8, { emissive: 0xffc46b }), bulbs, { shadow: false });

  // ── 風車：塔身合批，扇葉各自一組會轉 ──
  const sails = [];
  { const wood = std(0x6e5638), cloth = std(0xf4ecd8, { side: THREE.DoubleSide }), stone = std(0xf2e8d2), roof = std(0x8a5a3c);
    for (const m of LECTIO_WINDMILLS) {
      const y = surfaceAt ? surfaceAt(m.x, m.z) : CY, g = new THREE.Group(); g.position.set(m.x, y, m.z); g.rotation.y = -2.2; group.add(g); // 面向西南海風
      const add = (geo, mt, px, py, pz) => { const o = new THREE.Mesh(geo, mt); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      add(new THREE.CylinderGeometry(2.1, 2.8, 10, 14), stone, 0, 4.4, 0); add(new THREE.ConeGeometry(2.6, 2.6, 14), roof, 0, 10.7, 0); add(new THREE.BoxGeometry(1.2, 2.2, .3), wood, 0, 1.1, 2.62);
      const hub = new THREE.Group(); hub.position.set(0, 8.7, 2.7); g.add(hub);
      const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, 5.6, .12), wood, 8), cl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 3.9), cloth, 8);
      for (let i = 0; i < 8; i++) { dummy.rotation.order = 'XYZ'; dummy.rotation.set(0, 0, i / 8 * TAU); dummy.scale.set(1, 1, 1); dummy.position.set(-Math.sin(i / 8 * TAU) * 2.8, Math.cos(i / 8 * TAU) * 2.8, 0); dummy.updateMatrix(); arms.setMatrixAt(i, dummy.matrix);
        dummy.translateX(.6); dummy.translateY(.6); dummy.updateMatrix(); cl.setMatrixAt(i, dummy.matrix); }
      arms.castShadow = cl.castShadow = !eco; hub.add(arms, cl); hub.rotation.z = m.phase; sails.push(hub);
    } }
  if (buildPortal) { const p = buildPortal(THREE, CX, CY + .06, CZ, 0); group.add(p); }
  return { group, update(dt, wind = 1) { for (const s of sails) s.rotation.z += dt * (.35 + .5 * wind); } };
}
