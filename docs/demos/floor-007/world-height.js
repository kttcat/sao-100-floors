// world-height.js — 第七層地面高度的單一真相：畫面與走路讀同一個函式。
// 原本主地形、萊克西奧、特里布拉、驛站各算各的，走路取四者最大值，畫面則各鋪
// 一張面片；兩邊規則不同，交界處會浮空、沉入或出現斷層。
// 這裡按固定順序逐層疊加，後一層以前一層為底漸入：
//   主地形 → 萊克西奧（山城＋盤山路）→ 特里布拉 → 山路驛站
// 只負責合成，不含任何地點座標；地點資料與各層形狀仍在原模組。純函式、無 Three 依賴。
import { createTerrainField } from './terrain.js';
import { secondCityHeightAt, lectioSheetMask, city2RoadInfo, LECTIO_PATCH } from './second-city.js';
import { tribulaHeightAt, tribulaMaskAt, TRIBULA_PATCH } from './tribula.js';
import { waystationHeightAt, waystationMaskAt, WAYSTATION_PATCH } from './waystation.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const insetOf = (p, x, z) => Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z);

export const WORLD_HEIGHT = {
  mainHalf: 180,     // 主地形面片半寬（PlaneGeometry 360）；外側沒有主地形可看，也不再拿來走
  mainFade: 24,      // 主地形邊緣前多少公尺開始交棒給萊克西奧
  sinkM: 1.1,        // 兩張面片重疊時，退場的一張沉到地面下多深（避免共面閃爍）
  plazaLiftM: 0.18,  // 核心台地 -0.18，畫面另鋪廣場面：走路補回
  deepSinkM: 16,     // 完全被別張面片蓋住處再沉多深：主地形網格粗，只沉 1.1m 會從陡壁戳出
  deckHalfM: 2.6,    // 山路橋面半寬（路寬 5.2）
  plazaR: [99, 106], // 補回量由廣場外緣漸退到 0
};

export function createWorldHeight({ mainHeightAt = createTerrainField().heightAt } = {}) {
  const W = WORLD_HEIGHT;
  // 萊克西奧權重：城區橢圓內為 1；主地形走到盡頭的東／北側也交給它。
  const lectioWeight = (x, z) => {
    if (insetOf(LECTIO_PATCH, x, z) <= 0) return 0;
    const past = smoothstep(W.mainHalf - W.mainFade, W.mainHalf, Math.max(x, -z))
      * smoothstep(LECTIO_PATCH.x0, LECTIO_PATCH.x0 + 30, x)
      * smoothstep(-LECTIO_PATCH.z1, -LECTIO_PATCH.z1 + 12, -z);
    return Math.max(lectioSheetMask(x, z), past);
  };
  const withLectio = (x, z, base) => {
    const w = lectioWeight(x, z);
    return w > 0 ? lerp(base, secondCityHeightAt(x, z), w) : base;
  };
  const belowTribula = (x, z, main = mainHeightAt(x, z)) => withLectio(x, z, main);
  const belowWaystation = (x, z, main) => {
    const h = belowTribula(x, z, main);
    return tribulaMaskAt(x, z) > 0 ? tribulaHeightAt(x, z, h) : h;
  };
  /** 地面高度（公尺）。main 可傳入已算好的主地形高，省一次計算。 */
  const heightAt = (x, z, main) => {
    const h = belowWaystation(x, z, main);
    return waystationMaskAt(x, z) > 0 ? waystationHeightAt(x, z, h) : h;
  };

  // 有另一張面片負責顯示的程度：主地形在這些地方退到下面。
  const coveredByPatch = (x, z) => Math.max(
    lectioWeight(x, z) * smoothstep(16, 24, insetOf(LECTIO_PATCH, x, z)),
    tribulaMaskAt(x, z) * smoothstep(1, 5, insetOf(TRIBULA_PATCH, x, z)),
    waystationMaskAt(x, z) * smoothstep(1, 5, insetOf(WAYSTATION_PATCH, x, z)));
  // 兩張面片的退場區間錯開，任何位置都至少有一張正好在 heightAt。
  const terrainMeshAt = (x, z, main) => {
    const c = coveredByPatch(x, z);
    return heightAt(x, z, main) - W.sinkM * smoothstep(0.55, 0.85, c) - W.deepSinkM * smoothstep(0.9, 1, c);
  };
  const lectioMeshAt = (x, z) =>
    heightAt(x, z) - W.sinkM * (1 - smoothstep(0.2, 0.5, lectioWeight(x, z)));

  /**
   * 走路用的腳底高度：地面高度＋廣場鋪面補償；下限 0（溪溝與水面上沿用原本的平走）。
   * 階梯從山路下方穿過處，地面是階梯、路面是橋：單一高度只能選一層，沿用原行為走橋面。
   */
  const walkAt = (x, z, main) => {
    const plaza = 1 - smoothstep(W.plazaR[0], W.plazaR[1], Math.hypot(x, z));
    const road = city2RoadInfo(x, z);
    return Math.max(0, heightAt(x, z, main) + W.plazaLiftM * plaza, road.d <= W.deckHalfM ? road.y : 0);
  };
  return { heightAt, walkAt, terrainMeshAt, lectioMeshAt, belowTribula, belowWaystation, lectioWeight };
}
