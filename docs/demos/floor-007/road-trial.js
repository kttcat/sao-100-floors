// road-trial.js — F007 地圖一條路 fork 試作：?road=parallel1 才載入。
// 官方地圖作參考（private #65 D1-D38 文字已批、數字凍結停放；座標約定
// demo 米制、z 向南為正）。舊路 CITY2_ROAD 平行不動：本檔不改舊路座標、
// 碰撞、walkable、高度場，只在舊路南側 offset 一條視覺試作新路 ribbon，
// 供同機位比對走向/寬度/坡度感。數字（offset/寬度）為試作提案、待解凍，
// 不宣稱定案；B 段終點（Volupta vs 中心 casino）未定，本段只做入口一段。
// 不改賭場／抗火／Boss 數值；無旗標時 index 不載入本檔，逐字現行。
// 目的地語義（uyu 定「主城=Lectio」）：新路通往主城 Lectio，止於傳送門
// 廣場主城入口；舊路通往山城（海邊），續行上段之字路往瞭望塔。兩路起點
// 同為主城外環 NE 分岔，終點分開——新路不再與舊路同端點標籤混淆。
export const ROAD_DESTINATIONS = {
  newRoad: { label: '主城 Lectio', end: [248, -142] },       // 傳送門廣場主城入口
  oldRoad: { label: '山城（海邊）', end: [255, -254] },     // 續行瞭望塔，海邊山城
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
  g.fillStyle = '#f3ead8'; g.font = 'bold 52px sans-serif';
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
  addSign('新路 → 主城 Lectio', '#c9a227', seg[2]);
  addSign('舊路 → 山城（海邊）', '#8fb7c9', oldSeg[2], 11);
  addSign('主城 Lectio 入口', '#c9a227', seg[seg.length - 1]);
  const cont = road[Math.min(road.length - 1, oldSeg.length + 6)];
  if (cont) addSign('山城（海邊）→', '#8fb7c9', cont);
  return { mesh, signs, destinations: ROAD_DESTINATIONS, stats: routeStats(seg) };
}
