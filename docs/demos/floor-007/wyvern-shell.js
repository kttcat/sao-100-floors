// wyvern-shell.mjs — monster_canyon_wyvern 外殼本地原型（feature flag 預設關，未接 PR324 主流程）
// 來源：docs/shared/models/manifest.json 條目 monster_canyon_wyvern
//   path: docs/shared/models/monsters/monster_canyon_wyvern.glb
//   relative_from_demo: ../../shared/models/monsters/monster_canyon_wyvern.glb
//   floors_usable: ["020-100"]（不含第 7 層，借用理由見 wyvern-pr-draft.md，請維護者確認）
//   license: CC BY-SA 4.0；size_kb 2034；triangles 95000；target_height_m 4.2
// glb 靜態解析（2026-12-15，唯讀）：glTF 2.0、1 node（model）/1 mesh/1 material/3 textures，
//   skins 0、animations 0——無骨架、無動畫 clip，外殼只能整體位移/旋轉，頭頸/前腳/尾巴不會動。
//   extensionsRequired: EXT_meshopt_compression + EXT_texture_webp + KHR_mesh_quantization，
//   必須用 getSmartGltfLoader()（MeshoptDecoder 已接）載入，裸 GLTFLoader 會失敗。
// 原生尺寸（量化 POSITION accessor min/max × node scale 0.8587 推算，地面 y=0、x/z 置中）：
//   約 1.69（x 翼展）× 0.96（y 高）× 1.72（z 長）m；manifest target_height_m 4.2 是建議呈現高，非原生高。
// 朝向未實機確認：rotY 預設 0 為 provisional，實機看頭朝哪邊再調。

export const WYVERN = Object.freeze({
  id: 'monster_canyon_wyvern',
  url: '../../shared/models/monsters/monster_canyon_wyvern.glb',
  floorsUsable: ['020-100'],
  license: 'CC BY-SA 4.0',
  sizeKb: 2034,
  triangles: 95000,
  manifestTargetHeightM: 4.2,
  nativeSizeM: Object.freeze({ x: 1.692, y: 0.959, z: 1.717 }),
  hasSkin: false,
  hasAnimations: false,
});

// 對齊現行程序化龍身全長約 10m（boss-aghyellr.js 註解：全長約 10m、頭高約 4m）。
// 均勻縮放下高約 5.6m，比現行頭高 4m 高，provisional 待實機觀感再調 targetLength。
export function wyvernScale(targetLengthM = 10) {
  if (!(targetLengthM > 0)) throw new RangeError('targetLengthM must be > 0');
  return targetLengthM / WYVERN.nativeSizeM.z;
}

export function wyvernScaledSize(targetLengthM = 10) {
  const s = wyvernScale(targetLengthM);
  return { scale: s, x: WYVERN.nativeSizeM.x * s, y: WYVERN.nativeSizeM.y * s, z: WYVERN.nativeSizeM.z * s };
}

// 延後載入外殼。enabled 預設 false（feature flag）；eco 直接跳過。
// loadModel(url) -> Promise<Object3D-like>，注入以便 Node 測試；瀏覽器預設走 getSmartGltfLoader。
// proceduralMeshes：要隱藏的程序化龍身 mesh 清單。弱點環/警示環不在清單內，保持可見；
// 部位判定座標（boss parts）完全不碰，外殼只是視覺層。
// 失敗：console.warn 明示並還原程序化龍身可見，不靜默失效。
export async function attachWyvernShell({
  enabled = false,
  eco = false,
  parent,
  proceduralMeshes = [],
  loadModel = defaultLoadModel,
  targetLengthM = 10,
  rotY = 0,
  warn = console.warn,
  defer = defaultDefer,
} = {}) {
  if (!enabled) return { status: 'skipped', reason: 'feature-flag-off' };
  if (eco) return { status: 'skipped', reason: 'eco' };
  if (!parent?.add) throw new TypeError('parent with add() required');
  await new Promise((resolve) => defer(resolve));
  let shell;
  try {
    shell = await loadModel(WYVERN.url);
    if (!shell) throw new Error('loader returned empty scene');
  } catch (err) {
    warn('[floor-007] wyvern 外殼載入失敗，維持程序化龍身', err);
    for (const m of proceduralMeshes) m.visible = true;
    return { status: 'fallback', reason: String(err?.message ?? err) };
  }
  const s = wyvernScale(targetLengthM);
  shell.scale?.setScalar?.(s);
  if (shell.rotation) shell.rotation.y = rotY;
  shell.traverse?.((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  parent.add(shell);
  for (const m of proceduralMeshes) m.visible = false;
  return { status: 'attached', shell, scale: s, size: wyvernScaledSize(targetLengthM) };
}

function defaultDefer(fn) {
  if (typeof window !== 'undefined' && window.requestIdleCallback) window.requestIdleCallback(fn);
  else setTimeout(fn, 600);
}

async function defaultLoadModel(url) {
  const { getSmartGltfLoader } = await import('../floor-001/glb-rig-loader.js');
  const gltf = await getSmartGltfLoader().loadAsync(url);
  return gltf.scene;
}
