// 光影後處理：接共用 aincrad-lighting 管線（接觸陰影＋泛光＋調色），相對路徑零複製。
// 簽名對齊 CONTRIBUTING 紅線：createAincradCinemaPipeline(renderer, camera)，
// pipeline.render(scene)、pipeline.setMood(key)。不靜默失效：badge 明示 ON / fallback。
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';

export function createFloorLighting(renderer, scene, camera, badgeEl) {
  // 手機效能把關：低階裝置（小螢幕＋少核心）自動 eco 直繪，?eco=1 可強制，?eco=0 強制開管線。
  const ecoParam = new URLSearchParams(location.search).get('eco');
  const lowEnd = Math.min(innerWidth, innerHeight) < 480 && (navigator.hardwareConcurrency || 8) <= 4;
  const eco = ecoParam === '1' || (ecoParam !== '0' && lowEnd);
  let pipeline = null;
  if (eco) {
    if (badgeEl) badgeEl.textContent = '光影 eco（效能模式）';
    if (typeof window !== 'undefined') window.__F007_LIGHTING__ = 'eco';
    return {
      get active() { return false; },
      setNight() {},
      render() { renderer.render(scene, camera); }
    };
  }
  try {
    pipeline = createAincradCinemaPipeline(renderer, camera);
    pipeline?.setMood('afternoon');
  } catch (err) {
    console.warn('[floor-007] aincrad-lighting 接入失敗，降級直繪', err);
    pipeline = null;
  }
  if (badgeEl) badgeEl.textContent = pipeline ? '光影 ON' : '光影 fallback';
  if (typeof window !== 'undefined') window.__F007_LIGHTING__ = pipeline ? 'on' : 'fallback';
  return {
    get active() { return Boolean(pipeline); },
    setNight(night) { try { pipeline?.setMood(night ? 'dusk' : 'afternoon'); } catch { /* mood 為增強層 */ } },
    render() {
      if (pipeline) {
        try { pipeline.render(scene); return; }
        catch (err) {
          console.warn('[floor-007] pipeline.render 失敗，降級直繪', err);
          pipeline = null;
          if (badgeEl) badgeEl.textContent = '光影 fallback';
          if (typeof window !== 'undefined') window.__F007_LIGHTING__ = 'fallback';
        }
      }
      renderer.render(scene, camera);
    }
  };
}
