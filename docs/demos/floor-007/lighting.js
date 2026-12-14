// 光影後處理：動態 import 共用 aincrad-lighting 管線（接觸陰影＋泛光＋調色），相對路徑零複製。
// 簽名：createAincradCinemaPipeline(renderer, camera)，pipeline.render(scene)、setMood(key)。
// 降級保護：模組載入失敗或 render 失敗都退回直繪，badge 明示 ON / fallback / eco，不靜默失效、不黑畫面。
export function createFloorLighting(renderer, scene, camera, badgeEl) {
  const ecoParam = new URLSearchParams(location.search).get('eco');
  const lowEnd = Math.min(innerWidth, innerHeight) < 480 && (navigator.hardwareConcurrency || 8) <= 4;
  const eco = ecoParam === '1' || (ecoParam !== '0' && lowEnd);
  let pipeline = null;
  let night = false;
  const setBadge = (text, state) => {
    if (badgeEl) badgeEl.textContent = text;
    if (typeof window !== 'undefined') window.__F007_LIGHTING__ = state;
  };
  if (eco) {
    setBadge('光影 eco（效能模式）', 'eco');
  } else {
    setBadge('光影載入中…', 'loading');
    import('../floor-001/aincrad-lighting.js')
      .then(({ createAincradCinemaPipeline }) => {
        pipeline = createAincradCinemaPipeline(renderer, camera);
        if (!pipeline) throw new Error('pipeline unavailable (WebGL2 required)');
        pipeline.setMood(night ? 'dusk' : 'afternoon');
        setBadge('光影 ON', 'on');
      })
      .catch((err) => {
        console.warn('[floor-007] aincrad-lighting 接入失敗，降級直繪', err);
        pipeline = null;
        setBadge('光影 fallback', 'fallback');
      });
  }
  return {
    get active() { return Boolean(pipeline); },
    setNight(next) {
      night = next;
      try { pipeline?.setMood(night ? 'dusk' : 'afternoon'); } catch { /* mood 為增強層 */ }
    },
    resize(w, h) { try { pipeline?.resize?.(w, h); } catch { /* pipeline resize 為增強層 */ } },
    render() {
      if (pipeline) {
        try { pipeline.render(scene); return; }
        catch (err) {
          console.warn('[floor-007] pipeline.render 失敗，降級直繪', err);
          pipeline = null;
          setBadge('光影 fallback', 'fallback');
        }
      }
      renderer.render(scene, camera);
    }
  };
}
