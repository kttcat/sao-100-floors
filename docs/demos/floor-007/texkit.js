// 視覺 batch2 materials 試作（?mat=texkit 才載入；無旗標不執行本檔）
// 貼圖：ambientCG CC0（逐檔授權見 textures/CREDITS.json），WebP q95 量測合計 633,650 B。
// 貼圖檔走資產外置流程入 textures/；載不到時還原原材質，不擋玩法。
const SETS = {
  marble: { files: ['marble01_diff.webp', 'marble01_normal.webp', 'marble01_rough.webp'], repeat: 2 },
  metal: { files: ['metal012_diff.webp', 'metal012_normal.webp', 'metal012_rough.webp'], repeat: 3 },
  wood: { files: ['wood099_diff.webp', 'wood099_normal.webp', 'wood099_rough.webp'], repeat: 2 },
};
// 材質對應：白牆→大理石、鐵件→金屬、木作→木紋（taste log 見 PR）
const TARGETS = [['white', 'marble'], ['iron', 'metal'], ['trunk', 'wood']];

export function applyTexKit(THREE, mat) {
  const loader = new THREE.TextureLoader();
  const base = new URL('./textures/', import.meta.url).href;
  let applied = 0;
  for (const [matName, setName] of TARGETS) {
    const m = mat[matName];
    if (!m) continue;
    const set = SETS[setName];
    const orig = { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, color: m.color.getHex() };
    const load = (file, srgb) => new Promise((resolve, reject) => {
      loader.load(base + file, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(set.repeat, set.repeat);
        t.anisotropy = 8;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        resolve(t);
      }, undefined, reject);
    });
    Promise.all([load(set.files[0], true), load(set.files[1], false), load(set.files[2], false)])
      .then(([diff, normal, rough]) => {
        m.map = diff; m.normalMap = normal; m.roughnessMap = rough;
        m.normalScale = new THREE.Vector2(0.7, 0.7);
        if (matName === 'iron') m.color.setHex(0xbfc7cc); // 金屬圖本身偏暗，tint 提亮避免糊黑
        m.needsUpdate = true;
        applied++;
        console.info('[texkit] applied', matName, setName);
      })
      .catch(() => {
        m.map = orig.map; m.normalMap = orig.normalMap; m.roughnessMap = orig.roughnessMap;
        m.color.setHex(orig.color); m.needsUpdate = true;
        console.warn('[texkit] texture missing, kept original material:', matName, setName);
      });
  }
  return TARGETS.length;
}
