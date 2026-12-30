// world-height.test.mjs — 地面高度單一函式的不變量
// 跑法：node docs/demos/floor-007/tests/world-height.test.mjs
import { createWorldHeight, WORLD_HEIGHT } from '../world-height.js';
import { CITY2_ROAD, CITY2_PORTAL, CITY2_PORTAL_Y } from '../second-city.js';
import { TRIBULA_PATH } from '../tribula.js';
import { WAYSTATION_BRANCH } from '../waystation.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' ' + detail : ''}`);
};
const w = createWorldHeight();

// 三條可走道路：腳底高度貼著路面設計高
for (const [name, line] of [['山城路', CITY2_ROAD], ['特里布拉路', TRIBULA_PATH], ['驛站支路', WAYSTATION_BRANCH]]) {
  const worst = Math.max(...line.map(([x, z, y]) => Math.abs(w.walkAt(x, z) - y)));
  check(`${name}走路高度貼路面`, worst < 0.3, `最大差 ${worst.toFixed(2)}m`);
}
check('傳送門廣場高度', Math.abs(w.walkAt(CITY2_PORTAL.x, CITY2_PORTAL.z) - CITY2_PORTAL_Y) < 0.1);
check('主城廣場維持 0', Math.abs(w.walkAt(0, 0)) < 1e-6 && Math.abs(w.walkAt(50, 20)) < 1e-6);

// 面片不得高於地面；重疊處至少有一張正好在地面上
let above = 0, gap = 0, bad = 0;
for (let x = -179; x < 180; x += 3) for (let z = -179; z < 180; z += 3) {
  const h = w.heightAt(x, z), t = w.terrainMeshAt(x, z);
  above = Math.max(above, t - h);
  gap = Math.max(gap, h - t);
  if (!Number.isFinite(h)) bad++;
}
check('主地形面片不高於地面', above < 1e-9);
check('主地形面片下沉不超過設定', gap <= WORLD_HEIGHT.sinkM + WORLD_HEIGHT.deepSinkM + 1e-9);
check('高度皆為有限數', bad === 0);

// 兩處已知接縫：走 1mm 的高差上限（舊值 5.4m／3.8m）
const jump = (x, z, dx, dz) => {
  let q = 0;
  for (let i = 0; i < 7500; i++) {
    q = Math.max(q, Math.abs(w.walkAt(x + dx * (i + 1) * .001, z + dz * (i + 1) * .001) - w.walkAt(x + dx * i * .001, z + dz * i * .001)));
  }
  return q;
};
const a = jump(178, -80, 1, 0), b = jump(197, -207, 0, 1);
check('主地形東緣接縫不退步', a < 1.3, a.toFixed(2));
// b 落在兩段平行山路正中間，最近路段在此切換；要歸零得改山路本身的漸變寬度
check('山城西側接縫不退步', b < 3, b.toFixed(2));

console.log(failed ? `${failed} 項失敗` : '全部通過');
process.exit(failed ? 1 : 0);
