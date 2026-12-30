// bigmap-canvas.js — F007 大地圖 Canvas2D 一條路 fork 試作：?bigmap=canvas 才載入。
// 官方地圖作參考，不用舊錯誤 SVG 底圖；bounds 由現 fork 路心端點算出。
// 只畫一條路的兩種走法：商路（新路）→ 主城 Lectio 傳送門廣場 (248,-142)；
// 舊路・海防山路 → 山城（海邊）瞭望塔 (255,-254)。路心與 3D 同源：
// 舊路讀 CITY2_ROAD，新路讀 road-trial.js 的 offset/resample，不自建座標。
// website shell 試作、未公開；無旗標時 index 不載入本檔，逐字現行。
// 不改賭場／抗火／Boss 數值，不動舊路座標／碰撞／walkable。
import { offsetRoute, resampleRoute, entranceSegment, ROAD_DESTINATIONS } from './road-trial.js';

export const BIGMAP_LANDMARKS = [
  { label: '主城 Lectio', sub: '傳送門廣場', at: ROAD_DESTINATIONS.newRoad.end, color: '#c9a227', dx: -6, dy: 16, align: 'right' },
  { label: '山城（海邊）', sub: '瞭望塔', at: ROAD_DESTINATIONS.oldRoad.end, color: '#5b7d8c', dx: -6, dy: 4, align: 'right' },
];

// bounds：路心全部點 + 地標，外擴 pad 米；北朝上（z 小在上）、東朝右。
export function bigmapBounds(oldRoad, newSeg, pad = 22) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of [...oldRoad, ...newSeg]) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]);
  }
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

function polyline(g, pts, proj) {
  g.beginPath();
  pts.forEach((p, i) => { const [x, y] = proj(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
}

function label(g, text, x, y, { align = 'left', color = '#2b2620', size = 12, bold = true } = {}) {
  g.font = `${bold ? 'bold ' : ''}${size}px sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(243,234,216,0.9)';
  g.strokeText(text, x, y);
  g.fillStyle = color; g.fillText(text, x, y);
}

// 純繪圖：給 ctx 與 CSS 像素寬高，畫完整張圖（可獨立量測/截圖比對）。
export function drawBigMapCanvas(g, w, h, oldRoad) {
  const oldSeg = entranceSegment(oldRoad);
  const newSeg = resampleRoute(offsetRoute(oldSeg), oldSeg);
  const b = bigmapBounds(oldRoad, newSeg);
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxZ - b.minZ));
  const ox = (w - (b.maxX - b.minX) * scale) / 2, oy = (h - (b.maxZ - b.minZ) * scale) / 2;
  const proj = (p) => [ox + (p[0] - b.minX) * scale, oy + (p[1] - b.minZ) * scale];

  g.fillStyle = '#d9d0b6'; g.fillRect(0, 0, w, h);           // 陸地
  g.fillStyle = '#a8c8d4';                                    // 海（東南側示意）
  g.beginPath(); g.moveTo(w * 0.94, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.72, h);
  g.quadraticCurveTo(w * 0.92, h * 0.55, w * 0.94, 0); g.fill();
  g.strokeStyle = 'rgba(90,80,60,0.18)'; g.lineWidth = 1;     // 50m 格線
  for (let x = Math.ceil(b.minX / 50) * 50; x <= b.maxX; x += 50) {
    const [sx] = proj([x, b.minZ]); g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke();
  }
  for (let z = Math.ceil(b.minZ / 50) * 50; z <= b.maxZ; z += 50) {
    const [, sy] = proj([b.minX, z]); g.beginPath(); g.moveTo(0, sy); g.lineTo(w, sy); g.stroke();
  }

  g.lineCap = 'round'; g.lineJoin = 'round';
  g.setLineDash([]);
  g.strokeStyle = '#4a4238'; g.lineWidth = 5; polyline(g, oldRoad, proj);      // 舊路底
  g.strokeStyle = '#8fb7c9'; g.lineWidth = 3; polyline(g, oldRoad, proj);      // 海防山路
  g.strokeStyle = '#4a4238'; g.lineWidth = 5; polyline(g, newSeg, proj);       // 新路底
  g.strokeStyle = '#c9a227'; g.lineWidth = 3; g.setLineDash([7, 5]);           // 商路虛線
  polyline(g, newSeg, proj); g.setLineDash([]);

  const fork = proj(oldRoad[0]);
  g.fillStyle = '#2b2620'; g.beginPath(); g.arc(fork[0], fork[1], 4, 0, 7); g.fill();
  label(g, 'NE 分岔', fork[0] + 8, fork[1] - 10, { size: 11 });

  for (const lm of BIGMAP_LANDMARKS) {
    const [x, y] = proj(lm.at);
    g.fillStyle = '#f3ead8'; g.strokeStyle = lm.color; g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
    label(g, lm.label, x + lm.dx, y + lm.dy, { align: lm.align, size: 13 });
    label(g, lm.sub, x + lm.dx, y + lm.dy + 14, { align: lm.align, size: 10, bold: false, color: '#5a5244' });
  }

  label(g, '大地圖・一條路', 10, 14, { size: 14 });                            // 標題
  label(g, '商路 → 主城 Lectio', 10, h - 30, { size: 11, color: '#8a6d14' }); // 圖例
  label(g, '海防山路 → 山城（海邊）', 10, h - 13, { size: 11, color: '#44687a' });

  const bar = 50 * scale;                                                      // 50m 比例尺
  g.strokeStyle = '#2b2620'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(w - 12 - bar, h - 14); g.lineTo(w - 12, h - 14); g.stroke();
  label(g, '50m', w - 12 - bar / 2, h - 24, { align: 'center', size: 10, bold: false });

  label(g, 'N ↑', w - 16, 14, { align: 'center', size: 12 });                  // 指北
  return { bounds: b, scale, newSeg, oldSeg };
}

// DOM overlay：旗標內才開，關閉鈕 44px，canvas 隨容器寬（上限 560px）。
export function openBigMapCanvas(oldRoad) {
  const wrap = document.createElement('div');
  wrap.id = 'bigmap-canvas-wrap';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;align-items:center;' +
    'justify-content:center;background:rgba(11,11,15,0.72);padding:12px;box-sizing:border-box';
  const box = document.createElement('div');
  box.style.cssText = 'position:relative;width:min(560px,100%);background:#f3ead8;' +
    'border:2px solid #c9a227;border-radius:10px;overflow:hidden';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', '大地圖：一條路，商路往主城 Lectio，海防山路往山城海邊');
  canvas.style.cssText = 'display:block;width:100%';
  const close = document.createElement('button');
  close.textContent = '✕'; close.setAttribute('aria-label', '關閉大地圖');
  close.style.cssText = 'position:absolute;top:6px;right:6px;width:44px;height:44px;' +
    'border:1px solid #c9a227;border-radius:8px;background:rgba(20,18,14,0.85);color:#f3ead8;font-size:18px';
  close.onclick = () => wrap.remove();
  box.append(canvas, close); wrap.append(box); document.body.append(wrap);

  const draw = () => {
    const w = box.clientWidth, h = Math.round(w * 1.15);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.height = h + 'px';
    const g = canvas.getContext('2d'); g.scale(dpr, dpr);
    drawBigMapCanvas(g, w, h, oldRoad);
  };
  draw();
  window.addEventListener('resize', draw, { once: true });
  return wrap;
}
