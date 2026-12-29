// bigmap.js — F007 大地圖 A 段（Lectio 入口一段主路）旗標試作：?bigmap=a 才載入。
// 參考 F001 大地圖機制：路線虛線、地標標籤、距目標距離、比例尺、指北。
// A 段只畫主城外環 NE 入口 → Lectio 傳送門廣場；B 段（主城→Volupta）之後
// 沿同一套 UI 延伸路線/地標，不重畫。路線讀 second-city 的 CITY2_ROAD 同源路心，
// 不另存一份座標。主城是入口不是山城：A 段坡度低（路面 y 0→14），地圖不標山城。
// 底圖 floor-007-plan.svg（900m、north-up），transform 場景 xz+450＝SVG 公尺；
// route overlay SVG viewBox -450 -450 900 900，polyline 虛線；地標 left=(x+450)*scale；
// 比例尺寬 50*scale px；距離 hypot 直線。與既有 M 地圖同一套座標，不另建投影。
// 未定（不自行拍板）：B 段終點 blockout Volupta (-255,205) vs 中心 casino 未定，
// A 段入口路線不受影響先行。walkable 範圍以 index exploreBlocked 為準，地圖不另判。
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

// 比例尺像素寬：50m × scale（scale＝每公尺像素，與底圖 img 900*scale 同源）。
export function scaleBarPx(scale, meters = BIGMAP_A.scaleMeters) {
  return Math.round(meters * scale);
}
// 場景座標 → 底圖像素：(xz+450)*scale 再加平移 left/oy。
export function mapPx(x, z, scale, left = 0, oy = 0) {
  return [(x + 450) * scale + left, (z + 450) * scale + oy];
}

export function mountBigMapA({ road, getPlayer }) {
  const route = segmentARoute(road);
  const points = route.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const el = document.createElement('div');
  el.id = 'f007BigMapA';
  el.style.cssText = 'position:fixed;inset:0;display:none;place-items:center;background:rgba(4,18,24,.72);z-index:81;padding:8px;box-sizing:border-box';
  el.innerHTML = `<div role="dialog" aria-label="第七層大地圖 A 段" style="display:grid;gap:0;width:min(96vw,760px);max-height:94vh">
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#fff;border-radius:12px 12px 0 0;padding:8px 12px;box-sizing:border-box">
    <strong style="margin-right:auto;font-size:17px;color:#26313c">🗺️ 大地圖 A 段・Lectio 入口</strong>
    <span id="f007BigMapDist" style="font-size:15px;color:#26313c"></span>
    <button data-bigmap-scale="0.67" aria-label="縮小" style="min-width:44px;min-height:44px;border:1px solid #c9d2da;background:#fff;border-radius:8px;font-size:16px;cursor:pointer">−</button>
    <button data-bigmap-scale="1.5" aria-label="放大" style="min-width:44px;min-height:44px;border:1px solid #c9d2da;background:#fff;border-radius:8px;font-size:16px;cursor:pointer">＋</button>
    <button id="f007BigMapClose" aria-label="關閉大地圖" style="min-width:44px;min-height:44px;border:1px solid #c9d2da;background:#fff;border-radius:8px;font-size:16px;cursor:pointer">✕</button>
  </div>
  <div id="f007BigMapView" style="position:relative;height:min(62vh,640px);background:#aad3df;border-radius:0 0 12px 12px;overflow:hidden;touch-action:none">
    <img alt="第七層全層規劃圖" draggable="false" style="position:absolute;user-select:none;-webkit-user-drag:none">
    <svg viewBox="-450 -450 900 900" style="position:absolute;pointer-events:none" role="img" aria-label="A 段路線：主城外環 NE 入口至 Lectio 傳送門廣場">
      <polyline points="${points}" fill="none" stroke="#8a5a12" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/>
      <polyline points="${points}" fill="none" stroke="#d9b45b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 5"/>
    </svg>
    ${BIGMAP_A.landmarks.map(l => `<span data-landmark="${l.label}" style="position:absolute;transform:translate(${l.anchor === 'end' ? '-100%' : '0'},-130%);white-space:nowrap;background:#fff;border:1px solid #8a5a12;border-radius:999px;padding:2px 8px;font-size:13px;font-weight:700;color:#26313c;pointer-events:none">${l.icon} ${l.label}</span>`).join('')}
    <span id="f007BigMapPlayer" role="img" aria-label="目前位置" style="position:absolute;width:18px;height:18px;margin:-9px;border-radius:50%;background:#2f7fe0;border:3px solid #fff;box-shadow:0 1px 5px #0006;pointer-events:none"></span>
    <div aria-hidden="true" style="position:absolute;top:8px;right:10px;text-align:center;color:#26313c;font-weight:800;font-size:15px;line-height:1;text-shadow:0 1px 0 #fff">▲<br>N</div>
    <div style="position:absolute;left:10px;bottom:8px;color:#26313c;font-size:13px;font-weight:700;text-shadow:0 1px 0 #fff">
      <div id="f007BigMapScale" style="height:6px;border:2px solid #26313c;border-top:none;box-sizing:border-box"></div>
      <span>${BIGMAP_A.scaleMeters} m</span>
    </div>
  </div></div>`;
  document.body.appendChild(el);

  const view = el.querySelector('#f007BigMapView'), image = view.querySelector('img'),
    overlay = view.querySelector('svg'), distEl = el.querySelector('#f007BigMapDist'),
    playerEl = el.querySelector('#f007BigMapPlayer'), scaleEl = el.querySelector('#f007BigMapScale'),
    marks = [...el.querySelectorAll('[data-landmark]')];
  let open = false, loaded = false, timer = 0, scale = 1, left = 0, oy = 0;
  const minimum = () => Math.min(view.clientWidth / 900, view.clientHeight / 900);
  const bound = (o, space) => space > 0 ? space / 2 : Math.min(0, Math.max(space, o));

  function draw() {
    left = bound(left, view.clientWidth - 900 * scale);
    oy = bound(oy, view.clientHeight - 900 * scale);
    for (const n of [image, overlay]) {
      n.style.width = 900 * scale + 'px'; n.style.height = 900 * scale + 'px';
      n.style.left = left + 'px'; n.style.top = oy + 'px';
    }
    BIGMAP_A.landmarks.forEach((l, i) => {
      const [px, py] = mapPx(l.x, l.z, scale, left, oy);
      marks[i].style.left = px + 'px'; marks[i].style.top = py + 'px';
    });
    const p = getPlayer();
    const [px, py] = mapPx(p.x, p.z, scale, left, oy);
    playerEl.style.left = px + 'px'; playerEl.style.top = py + 'px';
    distEl.textContent = `距${BIGMAP_A.target.label} ${distanceMeters(p, BIGMAP_A.target)} m`;
    scaleEl.style.width = scaleBarPx(scale) + 'px';
  }
  function centerSegment() { // 開圖置中 A 段中點，scale 讓 225m 路線在 320px 也讀得到
    scale = Math.max(minimum(), view.clientWidth / 320);
    const [cx, cy] = mapPx(161, -98, scale);
    left = view.clientWidth / 2 - cx; oy = view.clientHeight / 2 - cy; draw();
  }
  function zoom(factor) {
    const next = Math.min(12, Math.max(minimum(), scale * factor));
    left = view.clientWidth / 2 - (view.clientWidth / 2 - left) * next / scale;
    oy = view.clientHeight / 2 - (view.clientHeight / 2 - oy) * next / scale;
    scale = next; draw();
  }
  function toggle(v) {
    open = v ?? !open;
    el.style.display = open ? 'grid' : 'none';
    clearInterval(timer);
    if (open) {
      if (!loaded) { loaded = true; image.src = './floor-007-plan.svg'; image.onload = centerSegment; }
      centerSegment(); timer = setInterval(draw, 500);
    }
  }
  el.querySelector('#f007BigMapClose').onclick = () => toggle(false);
  for (const b of el.querySelectorAll('[data-bigmap-scale]')) b.onclick = () => zoom(Number(b.dataset.bigmapScale));
  view.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.002)); };
  const touches = new Map();
  view.onpointerdown = e => { view.setPointerCapture(e.pointerId); touches.set(e.pointerId, e); };
  view.onpointermove = e => {
    const prev = touches.get(e.pointerId); if (!prev) return;
    touches.set(e.pointerId, e);
    if (touches.size === 1) { left += e.clientX - prev.clientX; oy += e.clientY - prev.clientY; draw(); }
  };
  view.onpointerup = view.onpointercancel = e => touches.delete(e.pointerId);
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
