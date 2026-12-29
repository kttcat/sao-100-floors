// bigmap.js — F007 大地圖 A 段（Lectio 入口一段主路）旗標試作：?bigmap=a 才載入。
// 參考 F001 大地圖機制：路線虛線、地標標籤、距目標距離、比例尺、指北。
// A 段只畫主城外環 NE 入口 → Lectio 傳送門廣場；B 段（主城→Volupta）之後
// 沿同一套 UI 延伸路線/地標，不重畫。路線讀 second-city 的 CITY2_ROAD 同源路心，
// 不另存一份座標。主城是入口不是山城：A 段坡度低（路面 y 0→14），地圖不標山城。
// 不改賭場／抗火／Boss 數值；無旗標時 index 不載入本檔，逐字現行。

export const BIGMAP_A = {
  // A 段終點＝傳送門廣場接點（CITY2_ROAD_CONTROL 末點），目標距離以此計。
  target: { x: 248, z: -142, label: 'Lectio 傳送門廣場' },
  landmarks: [
    { x: 74, z: -54, icon: '🚪', label: '主城外環 NE 入口', anchor: 'start', dx: 7 },
    { x: 248, z: -142, icon: '🌀', label: 'Lectio 傳送門廣場', anchor: 'end', dx: -7 },
    { x: 262, z: -148, icon: '🏛️', label: 'Lectio 入口', anchor: 'start', dx: 7 },
  ],
  scaleMeters: 50,
};

// A 段路心：CITY2_ROAD 由入口取到傳送門廣場接點（含），上段之字路不畫。
export function segmentARoute(road) {
  // 接點平滑後路心不精確落在 (248,-142)，取離目標最近點為 A 段終點。
  let end = 0, best = Infinity;
  road.forEach((p, i) => {
    const d = Math.hypot(p[0] - BIGMAP_A.target.x, p[1] - BIGMAP_A.target.z);
    if (d < best) { best = d; end = i; }
  });
  return road.slice(0, end + 1).map(p => [p[0], p[1]]);
}

export function distanceMeters(a, b) {
  return Math.round(Math.hypot(a.x - b.x, a.z - b.z));
}

// 比例尺像素寬：viewBox 寬（公尺）對應面板實際寬，50m 換算後夾在可讀範圍。
export function scaleBarPx(viewMeters, panelPx, meters = BIGMAP_A.scaleMeters) {
  if (!viewMeters || !panelPx) return 0;
  return Math.round(meters / viewMeters * panelPx);
}

export function mountBigMapA({ road, getPlayer }) {
  const route = segmentARoute(road);
  const xs = route.map(p => p[0]), zs = route.map(p => p[1]);
  const pad = 26;
  const minX = Math.min(...xs, ...BIGMAP_A.landmarks.map(l => l.x)) - pad;
  const maxX = Math.max(...xs, ...BIGMAP_A.landmarks.map(l => l.x)) + pad;
  const minZ = Math.min(...zs, ...BIGMAP_A.landmarks.map(l => l.z)) - pad;
  const maxZ = Math.max(...zs, ...BIGMAP_A.landmarks.map(l => l.z)) + pad;
  const viewW = maxX - minX, viewH = maxZ - minZ;
  const path = route.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const el = document.createElement('div');
  el.id = 'f007BigMapA';
  el.style.cssText = 'position:fixed;inset:0;display:none;place-items:center;background:rgba(4,18,24,.72);z-index:81;padding:8px;box-sizing:border-box';
  el.innerHTML = `<div role="dialog" aria-label="第七層大地圖 A 段" style="display:grid;gap:0;width:min(96vw,760px);max-height:94vh">
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#fff;border-radius:12px 12px 0 0;padding:8px 12px;box-sizing:border-box">
    <strong style="margin-right:auto;font-size:17px;color:#26313c">🗺️ 大地圖 A 段・Lectio 入口</strong>
    <span id="f007BigMapDist" style="font-size:15px;color:#26313c"></span>
    <button id="f007BigMapClose" aria-label="關閉大地圖" style="min-width:44px;min-height:44px;border:1px solid #c9d2da;background:#fff;border-radius:8px;font-size:16px;cursor:pointer">✕</button>
  </div>
  <div id="f007BigMapView" style="position:relative;background:#aad3df;border-radius:0 0 12px 12px;overflow:hidden">
    <svg viewBox="${minX} ${minZ} ${viewW} ${viewH}" style="display:block;width:100%;height:auto" role="img" aria-label="A 段路線：主城外環 NE 入口至 Lectio 傳送門廣場">
      <path d="${path}" fill="none" stroke="#8a5a12" stroke-width="5" stroke-linecap="round" opacity=".35"/>
      <path d="${path}" fill="none" stroke="#d9b45b" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="7 5"/>
      ${BIGMAP_A.landmarks.map(l => `<circle cx="${l.x}" cy="${l.z}" r="4.5" fill="#fff" stroke="#8a5a12" stroke-width="1.6"/>
      <text x="${l.x + (l.dx || 0)}" y="${l.z - 8}" text-anchor="${l.anchor || 'middle'}" font-size="10.5" font-weight="700" fill="#26313c" stroke="#fff" stroke-width="3" paint-order="stroke">${l.icon} ${l.label}</text>`).join('')}
      <circle id="f007BigMapPlayer" r="5" fill="#2f7fe0" stroke="#fff" stroke-width="2"/>
    </svg>
    <div aria-hidden="true" style="position:absolute;top:8px;right:10px;text-align:center;color:#26313c;font-weight:800;font-size:15px;line-height:1">▲<br>N</div>
    <div style="position:absolute;left:10px;bottom:8px;color:#26313c;font-size:13px;font-weight:700">
      <div id="f007BigMapScale" style="height:6px;border:2px solid #26313c;border-top:none;box-sizing:border-box"></div>
      <span>${BIGMAP_A.scaleMeters} m</span>
    </div>
  </div></div>`;
  document.body.appendChild(el);

  const distEl = el.querySelector('#f007BigMapDist');
  const playerEl = el.querySelector('#f007BigMapPlayer');
  const scaleEl = el.querySelector('#f007BigMapScale');
  const viewEl = el.querySelector('#f007BigMapView');
  let open = false, timer = 0;

  function draw() {
    const p = getPlayer();
    playerEl.setAttribute('cx', p.x); playerEl.setAttribute('cy', p.z);
    distEl.textContent = `距${BIGMAP_A.target.label} ${distanceMeters(p, BIGMAP_A.target)} m`;
    scaleEl.style.width = scaleBarPx(viewW, viewEl.clientWidth) + 'px';
  }
  function toggle(v) {
    open = v ?? !open;
    el.style.display = open ? 'grid' : 'none';
    clearInterval(timer);
    if (open) { draw(); timer = setInterval(draw, 500); }
  }
  el.querySelector('#f007BigMapClose').onclick = () => toggle(false);
  el.addEventListener('click', e => { if (e.target === el) toggle(false); });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyB') toggle();
    if (e.code === 'Escape' && open) toggle(false);
  });

  const btn = document.createElement('button');
  btn.textContent = '🗺️ A段';
  btn.setAttribute('aria-label', '開啟大地圖 A 段');
  btn.style.cssText = 'position:fixed;right:12px;bottom:84px;z-index:60;min-width:44px;min-height:44px;padding:8px 12px;border-radius:999px;border:1px solid #d9b45b;background:#10201c;color:#fff8e6;font-size:15px;font-weight:700;cursor:pointer';
  btn.onclick = () => toggle();
  document.body.appendChild(btn);
  return { toggle };
}
