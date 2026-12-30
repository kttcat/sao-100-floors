// road-trial.js — F007 地圖一條路 fork 試作：?road=parallel1 才載入。
// 官方地圖作參考（private #65 D1-D38 文字已批、數字凍結停放；座標約定
// demo 米制、z 向南為正）。舊路 CITY2_ROAD 平行不動：本檔不改舊路座標、
// 碰撞、walkable、高度場，只在舊路南側 offset 一條視覺試作新路 ribbon，
// 供同機位比對走向/寬度/坡度感。數字（offset/寬度）為試作提案、待解凍，
// 不宣稱定案；B 段終點（Volupta vs 中心 casino）未定，本段只做入口一段。
// 不改賭場／抗火／Boss 數值；無旗標時 index 不載入本檔，逐字現行。
// 目的地語義（uyu 定「主城=Lectio」）：新路即商路、更平，通往主城
// Lectio，止於傳送門廣場主城入口；舊路保留作山邊海邊的海防山路，
// 通往山城（海邊），續行上段之字路往瞭望塔。兩路起點同為主城外環
// NE 分岔，終點分開——新路不再與舊路同端點標籤混淆。
export const ROAD_DESTINATIONS = {
  newRoad: { label: '商路（新路）→ 主城 Lectio', end: [248, -142] }, // 傳送門廣場主城入口
  oldRoad: { label: '舊路・海防山路 → 山城（海邊）', end: [255, -254] }, // 續行瞭望塔，海邊山城
};

export const ROAD_TRIAL = {
  offsetMeters: 9,      // 試作：舊路中心線南側平行距（提案、待解凍）
  widthMeters: 4.6,     // 試作：路面寬（舊路 ribbon 5.2，略窄作區分）
  liftMeters: 0.09,     // 貼舊路 y + 微抬，避免 z-fighting
};

// 路心平行 offset：逐點取前後點切線、法線朝南（z 正側）偏移。
export function offsetRoute(road, offset = ROAD_TRIAL.offsetMeters) {
  return road.map((p, i) => {
    const a = road[Math.max(0, i - 1)], b = road[Math.min(road.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
    // 法線 (-tz, tx) 與 (tz, -tx) 取 z 分量為正者（南側）。
    let nx = -tz, nz = tx;
    if (nz < 0) { nx = -nx; nz = -nz; }
    const ramp = Math.min(1, i / 16, (road.length - 1 - i) / 16); // 兩端收斂回舊路端點
    return [p[0] + nx * offset * ramp, p[1] + nz * offset * ramp, p[2]];
  });
}

// offset 後彎內側點距壓縮；按弧長重取樣，y 以舊路弧長比例插值
// （舊版 y 按點 index 取整＋末端短距段，坡度尖峰 16.0%；弧長插值後
// 回到舊路量級 ≤9.6%，實測見交付量測。y 平滑反而抬高尖峰，不用。）
export function resampleRoute(pts, old, step = 3.2) {
  const cum = [0], ocum = [0];
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 1; i < old.length; i++)
    ocum.push(ocum[i - 1] + Math.hypot(old[i][0] - old[i - 1][0], old[i][1] - old[i - 1][1]));
  const total = cum[cum.length - 1], ototal = ocum[ocum.length - 1], out = [];
  const yAt = (f) => {
    const s = f * ototal;
    let i = 1; while (i < ocum.length - 1 && ocum[i] < s) i++;
    const t = (s - ocum[i - 1]) / Math.max(1e-6, ocum[i] - ocum[i - 1]);
    return old[i - 1][2] + (old[i][2] - old[i - 1][2]) * t;
  };
  for (let s = 0; s <= total; s += step) {
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
              pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, yAt(s / total)]);
  }
  // 末端與終點過近時併入終點，避免短距段坡度尖峰。
  const end = pts[pts.length - 1], last = out[out.length - 1];
  if (Math.hypot(end[0] - last[0], end[1] - last[1]) > step / 2)
    out.push([end[0], end[1], yAt(1)]);
  else out[out.length - 1] = [end[0], end[1], yAt(1)];
  return out;
}

export function routeStats(road) {
  let length = 0, maxGrade = 0;
  for (let i = 1; i < road.length; i++) {
    const d = Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
    length += d;
    if (d > 0) maxGrade = Math.max(maxGrade, Math.abs(road[i][2] - road[i - 1][2]) / d);
  }
  return { points: road.length, lengthMeters: length, maxGrade };
}

// 入口一段：舊路控制點末點 (248,-142) 傳送門廣場接點之前（含最近點）。
export function entranceSegment(road) {
  let end = 0, best = Infinity;
  road.forEach((p, i) => {
    const d = Math.hypot(p[0] - 248, p[1] + 142);
    if (d < best) { best = d; end = i; }
  });
  return road.slice(0, end + 1);
}

// 試作層路牌：canvas sprite 標目的地，只在旗標內出現，不動舊路任何物件。
function makeSign(THREE, text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,18,14,0.82)'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(4, 4, 504, 120);
  g.fillStyle = '#f3ead8';
  let fontSize = 52; // 長標示（如海防山路）自動縮字，不截斷
  g.font = `bold ${fontSize}px sans-serif`;
  while (fontSize > 24 && g.measureText(text).width > 472) {
    fontSize -= 2; g.font = `bold ${fontSize}px sans-serif`;
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66);
  // depthTest on：路牌被牆/山體遮擋時不穿透顯示（depthWrite off 避免透明邊暈）。
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), depthTest: true, depthWrite: false, transparent: true }));
  sp.scale.set(16, 4, 1); sp.renderOrder = 10;
  return sp;
}

export function buildRoadTrial(THREE, scene, road) {
  const oldSeg = entranceSegment(road);
  const seg = resampleRoute(offsetRoute(oldSeg), oldSeg);
  const half = ROAD_TRIAL.widthMeters / 2;
  const pos = [], idx = [];
  seg.forEach((p, i) => {
    const a = seg[Math.max(0, i - 1)], b = seg[Math.min(seg.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const len = Math.hypot(tx, tz) || 1; tx /= len; tz /= len;
    const nx = -tz, nz = tx, y = p[2] + ROAD_TRIAL.liftMeters;
    pos.push(p[0] + nx * half, y, p[1] + nz * half, p[0] - nx * half, y, p[1] - nz * half);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0xcbb489, roughness: 0.95, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1,
  }));
  mesh.receiveShadow = true; mesh.name = 'road-trial-parallel1';
  scene.add(mesh);
  // 分岔路牌三面：起點雙向、新路終點主城 Lectio、舊路續行山城（海邊）。
  const signs = [];
  const addSign = (text, color, p, dy = 6) => {
    const s = makeSign(THREE, text, color);
    s.position.set(p[0], p[2] + dy, p[1]); s.name = 'road-trial-sign';
    scene.add(s); signs.push(s);
  };
  addSign('商路（新路）→ 主城 Lectio', '#c9a227', seg[2]);
  addSign('舊路・海防山路 → 山城（海邊）', '#8fb7c9', oldSeg[2], 11);
  addSign('主城 Lectio 入口', '#c9a227', seg[seg.length - 1]);
  const cont = road[Math.min(road.length - 1, oldSeg.length + 6)];
  if (cont) addSign('海防山路 → 山城（海邊）', '#8fb7c9', cont);
  return { mesh, signs, destinations: ROAD_DESTINATIONS, stats: routeStats(seg) };
}

// ── 商路一段（?road=caravan1）：Lectio 出口 → 遮陽驛站涼亭 ──
// 資料先行（參考 floor-001/wilds 分法，只借機制）：路線/地標只寫座標
// 資料，3D 與地圖共用；高度只問 caravanHeightAt，地面/路/涼亭/擺件
// 落地同一真相。舊路（山邊海邊海防山路）保留不動，本段即商路新路、
// 沿舊路南側走，西端接驛站支路口，涼亭落在驛站廣場南緣。
// 東段分離＋西端做橋（uyu 定新路更平、過谷做橋）：東段南移離開
// 舊路（舊版與舊路距離 0–3m 近重疊、路面埋入地形 -0.6m；新版
// s≥36m 距舊路 ≥6m、多數 ≥10m，僅分岔首段與西端驛站交匯收斂）。
// 南移後跨谷浮空改作石橋（見 CARAVAN_BRIDGE）。高程按弧長均坡
// （總落差 10.2m／193.4m），坡度 5.27%，平於舊路入口段 9.57%。
// 數字為 fork 試作提案，實機走通/貼地待驗。
export const CARAVAN_ROUTE = [
  [248, -142, 14], [236, -108, 12.10], [218, -90, 10.76], [200, -70, 9.34],
  [184, -80, 8.34], [166, -68, 7.20], [148, -64, 6.23], [136, -80, 5.17],
  [128, -100, 4.04], [126, -104, 3.8],
];
// 橋段（uyu 定：商路經過山谷要做橋）：東段南移分離後路面高於谷底
// 地形 1–6.6m（secondCityHeightAt 實測），gap>1m 段落作石橋：
// 橋面即路面 ribbon＋兩側裙邊樑。橋下穿墩修法：舊墩為沿路向
// 4.8m 長的縱向牆（橫向僅 1.4m，橋面兩側無支撐、橋下中心被牆
// 佔據且無碰撞可穿）；改門式雙柱墩——兩柱立於橋面兩側 ±2.0m、
// 柱底各按實測地形落腳，橫樑托橋面，橋下中心淨空 3.1m 可穿行，
// 柱登記圓碰撞（在橋面邊緣，不擋橋面中心行走）。
// piers: [路上公尺, -2.0m 側柱底地形 y, +2.0m 側柱底地形 y]
// （2026-12-30 secondCityHeightAt 實測，資料先行、3D/地圖共用）
export const CARAVAN_BRIDGE = {
  spans: [[44, 164], [179, 9999]], // 路上公尺（末段夾到路線末端）
  pierOffset: 2.0, // 柱距路心橫向距（橋面半寬 2.6，柱在邊緣內）
  piers: [ // 柱底取柱足跡（.9×1.2）內地形最低點，斜坡低側不浮空
    [48, 8.34, 10.54], [64, 6.18, 8.75], [80, 4.72, 7.47],
    [96, 4.24, 7.12], [112, 3.41, 3.66], [128, 1.28, 3.83],
    [144, 0.76, 3.02], [160, 3.10, 5.12], [184, 1.97, 1.95],
    [190, -0.83, -1.01],
  ],
};
export function caravanOnBridge(s) {
  return CARAVAN_BRIDGE.spans.some(([a, b]) => s >= a && s <= Math.min(b, CARAVAN_LENGTH));
}
// 涼亭平台托高：亭下地形實測中心 y1.24、四柱腳 -0.47..2.57，
// 舊柱底按 caravanHeightAt（3.36..4.27）浮空且柱頂不齊。改石砌
// 平台托高至亭面 y3.4：平台基底 -1.4（低於擴展足跡地形最低
// -1.19，北側擋土面全高入地），四柱統一立於平台面、柱高 3.0
// 齊平托屋頂；南坡地形急升至亭面，南面 2 級石階接坡。
export const CARAVAN_PAVILION = { x: 134, z: -99, y: 3.4, hw: 3.2, hd: 2.6,
  platform: { hw: 4.1, hd: 3.5, topY: 3.4, baseY: -1.4, steps: 2 } };
export const CARAVAN_LANDMARKS = [
  { name: 'Lectio 出口', atMeters: 0 },
  { name: '橄欖園', atMeters: 55 },
  { name: '香料園', atMeters: 105 },
  { name: '遮陽驛站涼亭', atMeters: 9999 }, // 夾到路線末端
];
const _caravanCum = [0];
for (let i = 1; i < CARAVAN_ROUTE.length; i++)
  _caravanCum.push(_caravanCum[i - 1] + Math.hypot(
    CARAVAN_ROUTE[i][0] - CARAVAN_ROUTE[i - 1][0],
    CARAVAN_ROUTE[i][1] - CARAVAN_ROUTE[i - 1][1]));
export const CARAVAN_LENGTH = _caravanCum[_caravanCum.length - 1];
export function caravanPointAt(meters) {
  const s = Math.max(0, Math.min(CARAVAN_LENGTH, meters));
  let i = 1; while (i < _caravanCum.length - 1 && _caravanCum[i] < s) i++;
  const t = (s - _caravanCum[i - 1]) / Math.max(1e-6, _caravanCum[i] - _caravanCum[i - 1]);
  const a = CARAVAN_ROUTE[i - 1], b = CARAVAN_ROUTE[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
// 單一 heightAt：路心高＋橫向緩降，路/牆/樹/涼亭/腳都問它。
export function caravanHeightAt(x, z) {
  let best = { d: Infinity, y: 0 };
  for (let i = 0; i < CARAVAN_ROUTE.length - 1; i++) {
    const [ax, az, ay] = CARAVAN_ROUTE[i], [bx, bz, by] = CARAVAN_ROUTE[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best.d) best = { d, y: ay + (by - ay) * t };
  }
  return best.y - Math.max(0, best.d - 2.6) * 0.12;
}
export function buildCaravan(THREE, scene) {
  const group = new THREE.Group(); group.name = 'road-caravan1'; scene.add(group);
  const colliders = [], boxColliders = [];
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .95, flatShading: true });
  // 冷白石路面 ribbon（貼 heightAt）
  const pts = []; for (let s = 0; s <= CARAVAN_LENGTH; s += 3.2) pts.push(caravanPointAt(s));
  pts.push(caravanPointAt(CARAVAN_LENGTH));
  const pos = [], idx = [], half = 2.6;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    pos.push(p[0] - tz * half, p[2] + .12, p[1] + tx * half,
             p[0] + tz * half, p[2] + .12, p[1] - tx * half);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0xe6dcc4, roughness: .95, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2 }));
  road.receiveShadow = true; road.name = 'caravan-road'; group.add(road);
  // 兩側矮白石牆＋棕櫚/橄欖交替（instanced，固定位置不冒出）
  const wallAt = [], treeAt = [];
  for (let s = 6; s < CARAVAN_LENGTH - 8; s += 7) {
    const p = caravanPointAt(s), q = caravanPointAt(s + 2);
    let tx = q[0] - p[0], tz = q[1] - p[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    for (const side of [-1, 1]) {
      const x = p[0] - tz * 3.3 * side, z = p[1] + tx * 3.3 * side;
      wallAt.push([x, caravanHeightAt(x, z), z, Math.atan2(tx, tz)]);
    }
    if (!caravanOnBridge(s) && Math.round(s / 7) % 2 === 0) { // 橋上不種樹
      const side = Math.round(s / 14) % 2 ? 1 : -1;
      const x = p[0] - tz * 5.2 * side, z = p[1] + tx * 5.2 * side;
      treeAt.push([x, caravanHeightAt(x, z), z, Math.round(s / 14) % 2]);
      colliders.push({ x, z, r: .55 }); // 擺件建立即登記碰撞
    }
  }
  const dummy = new THREE.Object3D();
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .8, 3.4), mat(0xf0e9d8), wallAt.length);
  wallAt.forEach((w, i) => { dummy.position.set(w[0], w[1] + .4, w[2]); dummy.rotation.set(0, w[3], 0); dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix); });
  walls.castShadow = walls.receiveShadow = true; walls.frustumCulled = false; walls.name = 'caravan-walls'; group.add(walls);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .24, 3.4, 6), mat(0x8a6a4a), treeAt.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 0), mat(0x6d8f57), treeAt.length);
  treeAt.forEach((t, i) => {
    dummy.rotation.set(0, i * 1.7, t[3] ? .12 : 0);
    dummy.position.set(t[0], t[1] + 1.7, t[2]); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(t[0], t[1] + (t[3] ? 4.1 : 3.6), t[2]);
    dummy.scale.set(1, t[3] ? .55 : .8, 1); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(1, 1, 1);
  });
  trunks.castShadow = crowns.castShadow = true; trunks.frustumCulled = crowns.frustumCulled = false; group.add(trunks, crowns);
  // 石橋：裙邊樑（橋段兩側下垂 0.9m）＋橋墩落谷底＋橋台
  const skirtPos = [], skirtIdx = [];
  for (const [spanA, spanB] of CARAVAN_BRIDGE.spans) {
    const bEnd = Math.min(spanB, CARAVAN_LENGTH), base = skirtPos.length / 3;
    let n = 0;
    for (let s = spanA; s <= bEnd; s += 3.2) {
      const p = caravanPointAt(Math.min(s, bEnd)), q = caravanPointAt(Math.min(s + 2, bEnd));
      let tx = q[0] - p[0], tz = q[1] - p[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      for (const side of [-1, 1]) {
        const x = p[0] - tz * half * side, z = p[1] + tx * half * side;
        skirtPos.push(x, p[2] + .12, z, x, p[2] - .78, z);
      }
      if (n > 0) { const k = base + n * 4;
        skirtIdx.push(k - 4, k - 3, k, k - 3, k + 1, k, k - 2, k, k - 1, k - 1, k, k + 1); }
      n++;
    }
    for (const s of [spanA, bEnd]) { // 橋台：墩形石座托住橋端
      const p = caravanPointAt(s);
      const ab = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + .6, 1.6, 2.2), mat(0xd8cdb2)); // 橫向托橋端（舊版長軸沿路向，兩側懸空）
      const q = caravanPointAt(Math.min(s + 2, CARAVAN_LENGTH));
      ab.position.set(p[0], p[2] - .9, p[1]);
      ab.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]);
      ab.castShadow = ab.receiveShadow = true; ab.name = 'caravan-bridge-abutment'; group.add(ab);
      boxColliders.push({ x: p[0], z: p[1], hw: half + .3, hd: 1.1, ry: ab.rotation.y,
        yMin: p[2] - 1.7, yMax: p[2] - .1, kind: 'bridge-abutment' }); // 高度感知資料，hook 接 groundY 時啟用
    }
  }
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  skirtGeo.setIndex(skirtIdx); skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, new THREE.MeshStandardMaterial({
    color: 0xd8cdb2, roughness: .95, side: THREE.DoubleSide }));
  skirt.castShadow = skirt.receiveShadow = true; skirt.name = 'caravan-bridge-skirt'; group.add(skirt);
  for (const [s, baseMinus, basePlus] of CARAVAN_BRIDGE.piers) {
    const p = caravanPointAt(s), q = caravanPointAt(Math.min(s + 2, CARAVAN_LENGTH));
    let tx = q[0] - p[0], tz = q[1] - p[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const ry = Math.atan2(tx, tz), topY = p[2] - .3;
    // 門式雙柱：柱底入地 .5，柱頂齊平托橫樑；柱登記碰撞防穿墩。
    for (const [side, baseY] of [[-1, baseMinus], [1, basePlus]]) {
      const x = p[0] - tz * CARAVAN_BRIDGE.pierOffset * side;
      const z = p[1] + tx * CARAVAN_BRIDGE.pierOffset * side;
      const h = Math.max(.5, topY - (baseY - .5));
      const col = new THREE.Mesh(new THREE.BoxGeometry(.9, h, 1.2), mat(0xcfc2a4));
      col.position.set(x, baseY - .5 + h / 2, z); col.rotation.y = ry;
      col.castShadow = col.receiveShadow = true; col.name = 'caravan-bridge-pier'; group.add(col);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.5, .45, 1.8), mat(0xd8cdb2));
      foot.position.set(x, baseY - .28, z); foot.rotation.y = ry;
      foot.castShadow = foot.receiveShadow = true; foot.name = 'caravan-bridge-footing'; group.add(foot);
      colliders.push({ x, z, r: .6 }); // 擺件建立即登記碰撞（r 蓋柱半深 .6；橋面邊緣，不擋中心）
    }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + .4, .35, 1.6), mat(0xd8cdb2));
    cap.position.set(p[0], topY + .05, p[1]); cap.rotation.y = ry;
    cap.castShadow = true; cap.name = 'caravan-bridge-cap'; group.add(cap);
  }
  // 遮陽驛站涼亭：平台托高＋四柱＋陶土坡頂，柱登記碰撞，亭下可走
  const P = CARAVAN_PAVILION, PF = P.platform;
  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(PF.hw * 2, PF.topY - PF.baseY, PF.hd * 2), mat(0xcbbfa3));
  terrace.position.set(P.x, (PF.topY + PF.baseY) / 2, P.z);
  terrace.castShadow = terrace.receiveShadow = true;
  terrace.name = 'caravan-pavilion-platform'; group.add(terrace);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(PF.hw * 2 + .5, .28, PF.hd * 2 + .5), mat(0xe6dcc4));
  slab.position.set(P.x, PF.topY - .14, P.z); // 板面齊平亭面 topY
  slab.castShadow = slab.receiveShadow = true; slab.name = 'caravan-pavilion-slab'; group.add(slab);
  // 北面擋土落差約 4.4m：北緣矮欄防墜（南面石階入口不設）
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(PF.hw * 2 + .5, .55, .3), mat(0xf0e9d8));
  parapet.position.set(P.x, PF.topY + .28, P.z - PF.hd - .1);
  parapet.castShadow = parapet.receiveShadow = true; parapet.name = 'caravan-pavilion-parapet'; group.add(parapet);
  boxColliders.push({ x: P.x, z: P.z, hw: PF.hw + .25, hd: PF.hd + .25, ry: 0,
    yMin: PF.baseY, yMax: PF.topY, kind: 'pavilion-platform' }); // 高度感知資料，hook 接 groundY 時啟用（現 hook 只 push 圓碰撞）
  // 南面石階：南坡地形急升（z-95.5 約 y2.82、z-94.2 約 y3.4 齊亭面），
  // 平台南面僅露約 .58，2 級石階接南坡地面（多級會埋入升坡，實測否決）
  for (let i = 0; i < PF.steps; i++) {
    const stepTop = PF.topY - (i + 1) * .19;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, .38, .44), mat(0xd8cdb2));
    step.position.set(P.x, stepTop - .19, P.z + PF.hd + .12 + i * .4);
    step.castShadow = step.receiveShadow = true; step.name = 'caravan-pavilion-step'; group.add(step);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = P.x + sx * P.hw, z = P.z + sz * P.hd;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 3, 8), mat(0xf0e9d8));
    post.position.set(x, PF.topY + 1.5, z); post.castShadow = true; group.add(post);
    colliders.push({ x, z, r: .4 });
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 1.8, 4), mat(0xb4653f));
  roof.position.set(P.x, P.y + 3.9, P.z); roof.rotation.y = Math.PI / 4;
  roof.castShadow = true; roof.name = 'caravan-pavilion-roof'; group.add(roof);
  const sign = makeSign(THREE, '遮陽驛站', '#c9a227');
  sign.position.set(P.x, P.y + 6.4, P.z); group.add(sign);
  const sign2 = makeSign(THREE, '商路（新路）→ Lectio', '#c9a227');
  const e = caravanPointAt(4); sign2.position.set(e[0], e[2] + 6, e[1]); group.add(sign2);
  // 平地新 Lectio 地形同旗標預覽（商路之後改接東南門；本票只建地形）。
  const grassApron = buildGrassApron(THREE, scene); // 1 補地面（北/西草地，東南留海）
  const lectioPlain = buildLectioPlain(THREE, scene);
  return { group, colliders, boxColliders, lectioPlain, grassApron, world: WORLD, worldHeightAt, lengthMeters: CARAVAN_LENGTH,
    stats: routeStats(CARAVAN_ROUTE), landmarks: CARAVAN_LANDMARKS,
    bridge: CARAVAN_BRIDGE, pavilion: CARAVAN_PAVILION };
}

// ── 平地新 Lectio 地形（uyu 定：新主城不在山上、山城在東南方、
// 主城在山城西北方，先建地形）──
// 依 v6.3（SVG/JSON/YAML，px 非公尺、只取相對佈局）：Lectio 在東側、
// 核心圓區＋轉移門居中、北路向北、驛站/港區在南側後續接。demo 米制
// 座標約定 x 東、z 南：山城中心 (255,-205) 為東南錨點，新主城平地
// 中心 (108,-264) 在其西北（dx-147、dz-59，距 158m），不再放山城
// 以南東南海濱（前版 [255,-64] 落點作廢）。該處現為海面（山城 sheet
// 外 secondCityHeightAt 實測 -2.4），本 sheet 填出平地；東緣與山城
// 西北山腳相接（山腳高於平地處由山城 sheet 覆蓋、平地岸坡埋入，
// 核心建城面不壓山城，實測見交付量測）。東南門大道朝山城/商路
// 方向開口，商路之後改接東南門，不再爬山城傳送門。
// 資料先行：地形範圍/高度/地標只寫座標資料，3D 與地圖共用；高度只問
// lectioPlainHeightAt，之後建築/路/角色腳同一真相。核心全平（建城面）、
// 田野環微起伏、岸坡緩降入海、東南門大道切坡入城。數字為 fork 試作
// 提案，待 uyu 定案；不改舊路/山城/賭場數值，無旗標時 index 不載入。
export const LECTIO_PLAIN = {
  center: [108, -264], rx: 74, rz: 45, // 平地橢圓（demo 米制，z 向南）
  mountainCity: [255, -205], // 山城錨點（東南方，舊路終點海防山城）
  groundY: 3.4, // 建城面（同山城港區 y3.5 量級，商路西端涼亭面 3.4 齊平）
  coreE: .68, // 橢圓參數 e<coreE 全平建城面（約 101×61m，大道走廊除外）
  fieldE: .88, // coreE–fieldE 田野微起伏環
  seabedY: -2.4, // 岸坡降至海床（同山城 sheet 收邊）
  // uyu 定：未做好的 3D 部分做成大海。平地橢圓外不留矩形 sheet 角/
  // 未建地形，一律海面；海面橢圓比平地大一圈，岸坡入海自然交界。
  seaY: -.05, seaRx: 160, seaRz: 109, // 海面（x -52..268、z -373..-155）
  // 東南門大道：東南岸 gateY 緩升至建城面，軸線 NW–SE 朝山城方向。
  avenue: { from: [162, -238], to: [96, -270], halfWidth: 3.6, gateY: 2.0, flatT: .55 },
};
export const LECTIO_PLAIN_LANDMARKS = [
  { name: 'Lectio 東南門', at: [150, -244] },
  { name: 'Lectio 中央廣場', at: [108, -264] },
  { name: 'Lectio 北岸', at: [108, -302] },
  { name: 'Lectio 西岸', at: [42, -264] },
];
const _smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function lectioPlainE(x, z) {
  const P = LECTIO_PLAIN;
  return Math.hypot((x - P.center[0]) / P.rx, (z - P.center[1]) / P.rz);
}
// 大道投影：t=0 東南門外端、t=1 西北端；d 為距軸線橫向距（3D/地圖共用）。
export function lectioAvenueInfo(x, z) {
  const A = LECTIO_PLAIN.avenue;
  const dx = A.to[0] - A.from[0], dz = A.to[1] - A.from[1];
  const t = Math.max(0, Math.min(1, ((x - A.from[0]) * dx + (z - A.from[1]) * dz) / (dx * dx + dz * dz)));
  return { t, d: Math.hypot(x - (A.from[0] + dx * t), z - (A.from[1] + dz * t)) };
}
// 單一 heightAt：橢圓外回 null（非本平地，呼叫端用既有地形/海面）。
export function lectioPlainHeightAt(x, z) {
  const P = LECTIO_PLAIN, e = lectioPlainE(x, z);
  if (e > 1) return null;
  // 田野微起伏只在 core 外漸入，核心建城面嚴格全平。
  const undulate = .3 * Math.sin(x * .045 + 1.3) * Math.cos(z * .06 - .7)
    * _smooth(P.coreE, P.fieldE, e);
  let h = P.groundY + undulate;
  h += (P.seabedY - h) * _smooth(P.fieldE, 1, e); // 岸坡緩降入海
  // 東南門大道：東南岸切坡入城，gateY 緩升至建城面（坡度見交付量測），
  // 路廊內壓平、兩側漸入田野/岸坡，不留垂直切牆。
  const A = P.avenue, info = lectioAvenueInfo(x, z);
  if (info.d < A.halfWidth + 5.5) {
    const profY = A.gateY + (P.groundY - A.gateY) * _smooth(0, A.flatT, info.t);
    const w = 1 - _smooth(A.halfWidth, A.halfWidth + 5.5, info.d);
    h += (profY - h) * w;
  }
  return h;
}
export function inLectioPlain(x, z) { return lectioPlainE(x, z) < .92; }

export function buildLectioPlain(THREE, scene) {
  const P = LECTIO_PLAIN;
  const group = new THREE.Group(); group.name = 'lectio-plain'; scene.add(group);
  // 地面分塊每邊偶數段（驗收口徑）；頂點色分帶：建城面/田野/沙岸/海床/大道。
  const SEG_X = 96, SEG_Z = 64;
  const x0 = P.center[0] - P.rx, z0 = P.center[1] - P.rz;
  const pos = [], col = [], idx = [];
  const cCore = [.85, .79, .64], cField = [.48, .60, .35], cField2 = [.56, .65, .38];
  const cSand = [.87, .80, .62], cSea = [.24, .42, .46], cAvenue = [.90, .85, .71];
  for (let j = 0; j <= SEG_Z; j++) for (let i = 0; i <= SEG_X; i++) {
    const x = x0 + (2 * P.rx * i) / SEG_X, z = z0 + (2 * P.rz * j) / SEG_Z;
    const h = lectioPlainHeightAt(x, z) ?? P.seabedY;
    pos.push(x, h, z);
    const e = lectioPlainE(x, z);
    let c = e < P.coreE ? cCore
      : (Math.sin(x * .11) * Math.cos(z * .13) > 0 ? cField : cField2);
    if (h < 1.1) c = cSand;
    if (h < -.4) c = cSea;
    if (lectioAvenueInfo(x, z).d < P.avenue.halfWidth && h > -.4) c = cAvenue;
    col.push(...c);
  }
  for (let j = 0; j < SEG_Z; j++) for (let i = 0; i < SEG_X; i++) {
    // 橢圓外未建區不鋪地形 sheet（矩形角作廢），交給下方海面。
    const cx = x0 + (2 * P.rx * (i + .5)) / SEG_X;
    const cz = z0 + (2 * P.rz * (j + .5)) / SEG_Z;
    if (lectioPlainE(cx, cz) > 1.04) continue; // 海床環沉水面下，岸線不鋸齒
    const a = j * (SEG_X + 1) + i, b = a + 1, c = a + SEG_X + 1, d = c + 1;
    idx.push(a, c, b, b, c, d); // 朝上法線（z 向南）
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .97, flatShading: true }));
  ground.receiveShadow = true; ground.name = 'lectio-plain-ground'; group.add(ground);
  // 大海：覆蓋平地周邊未建區（北/西/南外海、東至山城山腳），
  // 岸坡在 seaY 附近入水，不留未完成地形塊。色取山城 midSea。
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1, 96),
    new THREE.MeshStandardMaterial({ color: 0x2f84a3, transparent: true,
      opacity: .88, roughness: .32, metalness: 0, depthWrite: false }));
  sea.rotation.x = -Math.PI / 2;
  sea.scale.set(P.seaRx, P.seaRz, 1); // 旋轉後 local y 對應 world z
  sea.position.set(P.center[0], P.seaY, P.center[1]);
  sea.name = 'lectio-plain-sea'; group.add(sea);
  // 中央廣場地標石（地形階段只標位置，建築後續票）：石環＋路牌。
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.6, .35, 36),
    new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: .95, flatShading: true }));
  ring.position.set(P.center[0], P.groundY + .17, P.center[1]);
  ring.receiveShadow = true; ring.name = 'lectio-plain-plaza'; group.add(ring);
  const sign = makeSign(THREE, 'Lectio 主城（平地）', '#c9a227');
  sign.position.set(P.center[0], P.groundY + 7, P.center[1]); group.add(sign);
  const gateAt = LECTIO_PLAIN_LANDMARKS[0].at;
  const gate = makeSign(THREE, 'Lectio 東南門', '#c9a227');
  gate.position.set(gateAt[0], lectioPlainHeightAt(gateAt[0], gateAt[1]) + 6, gateAt[1]); group.add(gate);
  return { group, ground, sea, plain: P, landmarks: LECTIO_PLAIN_LANDMARKS,
    heightAt: lectioPlainHeightAt, segments: [SEG_X, SEG_Z] };
}

// ── 世界資料 1+2a（fork 試作，private #75）──
// 1 補地面：平地主城北/西未建區補草地裙邊（land apron），東南留海，
//   對齊 v6.3「海只在南到東南」；與 uyu「未做好做大海」衝突未拍，
//   本層只在 ?road=caravan1 旗標內、fork 預覽，不開 PR、不改 index
//   墊底圓盤（真 demo 露草地需 index 票，見交付報告 PENDING）。
// 2a 單一世界資料＋瀏覽器即時計算：WORLD 集中分區/道路/水/地標
//   （引用既有常數，不複製座標），worldHeightAt 固定疊加順序產生
//   同一份高度，3D 地面/俯視圖/之後碰撞與地圖都讀它。不預生高度檔、
//   不增加下載。只借第 74 層機制，不搬其程式碼/座標/數值。
// 疊加順序（固定，後者覆蓋/混合前者）：
//   海床基底 → 草地裙邊 → 平地主城 → 商路走廊 → 涼亭平台
export const WORLD = {
  version: 'f007-world-1-2a-proposal',
  coords: 'demo 米制，x 東、z 南，y 高',
  zones: [
    { id: 'lectio-plain', kind: 'city-plain', ref: 'LECTIO_PLAIN' },
    { id: 'grass-apron-nw', kind: 'grassland', center: [8, -330], rx: 185, rz: 118, groundY: 2.7 },
    { id: 'sea-se', kind: 'sea', ref: 'LECTIO_PLAIN.seaY/seaRx/seaRz', sector: 'south-to-southeast' },
    { id: 'mountain-city', kind: 'anchor-only', at: [255, -205] }, // 山城不搬（第 3 步）
  ],
  roads: [
    { id: 'caravan-new', kind: '商路（新路，更平）', ref: 'CARAVAN_ROUTE', bridge: 'CARAVAN_BRIDGE' },
    { id: 'old-coastal-defense', kind: '舊路海防山路（保留不動）', ref: 'ROAD_DESTINATIONS.oldRoad' },
  ],
  water: [{ id: 'sea', y: -0.05, sector: 'south-to-southeast' }],
  landmarks: 'CARAVAN_LANDMARKS + LECTIO_PLAIN_LANDMARKS',
  layers: ['seabed', 'grass-apron', 'lectio-plain', 'caravan-corridor', 'pavilion-platform'],
};
const _apron = WORLD.zones[1];
export function grassApronE(x, z) {
  const dx = (x - _apron.center[0]) / _apron.rx, dz = (z - _apron.center[1]) / _apron.rz;
  const ang = Math.atan2(dz, dx);
  // 海岸不規則：低頻角度噪聲，避免完美橢圓盤感（確定性，2D/3D 同值）。
  const wobble = 1 + .055 * Math.sin(ang * 3 + 1.2) + .035 * Math.sin(ang * 7 - .6);
  return Math.hypot(dx, dz) / wobble;
}
// 草地裙邊高度：核心緩丘、邊緣沉入海床；橢圓外 null（交回海/既有地形）。
export function grassApronHeightAt(x, z) {
  const e = grassApronE(x, z);
  if (e > 1) return null;
  const hills = .55 * Math.sin(x * .021 + .8) * Math.cos(z * .027 - .4) * _smooth(.25, .8, e);
  let h = _apron.groundY + hills;
  h += (-2.4 - h) * _smooth(.82, 1, e); // 岸緣入海，不留直角 sheet 邊
  // 東南留海扇區（相對平地中心 x>118 且 z>-254）：漸沉入海床，
  // 高度函式與 mesh 同一規則，扇區邊不留懸崖/破洞。
  if (x > 118 && z > -254) {
    const into = Math.min(x - 118, z + 254);
    h += (-2.4 - h) * _smooth(0, 42, into);
  }
  return h;
}
export function caravanInfo(x, z) {
  let best = { d: Infinity, y: 0 };
  for (let i = 0; i < CARAVAN_ROUTE.length - 1; i++) {
    const [ax, az, ay] = CARAVAN_ROUTE[i], [bx, bz, by] = CARAVAN_ROUTE[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best.d) best = { d, y: ay + (by - ay) * t };
  }
  return best;
}
// 單一高度真相（2a 即時計算）：回傳 {h, source}，source 供遮罩/地圖/除錯。
export function worldSampleAt(x, z) {
  let h = -2.4, source = 'seabed';
  const apron = grassApronHeightAt(x, z);
  if (apron !== null && apron > h) { h = apron; source = 'grass-apron'; }
  const plain = lectioPlainHeightAt(x, z);
  if (plain !== null) {
    // 岸緣混合：plain 岸坡沉至海床處不硬覆蓋草地裙邊，避免 e=1 跳高。
    const w = apron === null ? 1 : 1 - _smooth(.86, 1, lectioPlainE(x, z));
    h = h * (1 - w) + plain * w;
    if (w > .5) source = 'lectio-plain';
  }
  const road = caravanInfo(x, z);
  if (road.d < 7) { // 商路走廊：路心全權、邊緣漸入地形，橋面高即路面高
    const w = 1 - _smooth(2.6, 7, road.d);
    h += (road.y - h) * w;
    if (w > .5) source = 'caravan-corridor';
  }
  const PF = CARAVAN_PAVILION.platform;
  if (Math.abs(x - CARAVAN_PAVILION.x) <= PF.hw && Math.abs(z - CARAVAN_PAVILION.z) <= PF.hd) {
    h = Math.max(h, PF.topY); source = 'pavilion-platform';
  }
  return { h, source };
}
export function worldHeightAt(x, z) { return worldSampleAt(x, z).h; }

// 補地面 mesh：偶數分塊、頂點色草原分帶，高度只問 grassApronHeightAt；
// 東南扇區不鋪（留海）：以平地中心為原點，方向落在東南象限且在
// 平地橢圓外者跳過，避免草地蓋掉東南海面。
export function buildGrassApron(THREE, scene) {
  const SEG_X = 96, SEG_Z = 64;
  const x0 = _apron.center[0] - _apron.rx, z0 = _apron.center[1] - _apron.rz;
  const pos = [], col = [], idx = [];
  const cA = [.33, .49, .26], cB = [.41, .55, .30], cC = [.49, .59, .33], cSand = [.83, .76, .58];
  for (let j = 0; j <= SEG_Z; j++) for (let i = 0; i <= SEG_X; i++) {
    const x = x0 + (2 * _apron.rx * i) / SEG_X, z = z0 + (2 * _apron.rz * j) / SEG_Z;
    const h = grassApronHeightAt(x, z) ?? -2.4;
    pos.push(x, h, z);
    const n = Math.sin(x * .013 + z * .019) + .6 * Math.sin(x * .037 - z * .011 + 2);
    let c = n > .35 ? cB : cA;
    if (n > 1.05) c = cC;
    if (h < .7) c = cSand;
    col.push(...c);
  }
  const P = LECTIO_PLAIN;
  for (let j = 0; j < SEG_Z; j++) for (let i = 0; i < SEG_X; i++) {
    const cx = x0 + (2 * _apron.rx * (i + .5)) / SEG_X;
    const cz = z0 + (2 * _apron.rz * (j + .5)) / SEG_Z;
    if (grassApronE(cx, cz) > 1.02) continue;
    // 東南留海由 grassApronHeightAt 扇區漸沉處理，mesh 不硬切邊。
    const a = j * (SEG_X + 1) + i, b = a + 1, c = a + SEG_X + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .97, flatShading: true }));
  mesh.receiveShadow = true; mesh.name = 'world-grass-apron-nw';
  scene.add(mesh);
  return { mesh, segments: [SEG_X, SEG_Z], triangles: idx.length / 3 };
}
