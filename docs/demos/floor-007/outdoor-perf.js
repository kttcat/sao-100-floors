// 戶外效能止血（floor-007）：純邏輯＋裝飾建構，不碰 casino interior、不改數值。
// 手機 geometry tier：mobile 不再用桌機幾何密度；eco 沿用既有最省檔。
// zone switch：遲滯切換，避免邊界來回切區造成陰影重繪與 detail gate 抖動。
// shadow list：只有地標／主體結構投陰影；裝飾、細節、透明件在 mobile/eco 不投。
export const GEOMETRY_TIERS = {
  desktop: { segmentScale: 1, detailReach: 1, scatterScale: 1, shadowDecoration: true },
  mobile: { segmentScale: 0.7, detailReach: 0.45, scatterScale: 0.65, shadowDecoration: false },
  eco: { segmentScale: 0.5, detailReach: 0.18, scatterScale: 0.45, shadowDecoration: false },
};
export function geometryTier(tier = 'desktop') {
  return GEOMETRY_TIERS[tier] || GEOMETRY_TIERS.desktop;
}
export function scaledSegments(base, tier = 'desktop', min = 3) {
  return Math.max(min, Math.round(base * geometryTier(tier).segmentScale));
}
// 戶外分區中心（demo 米制正本）：Tribula 西北、樹宮 expansion band、Volupta 南、Lectio 東、出生南。
export const OUTDOOR_ZONES = [
  { id: 'tribula', x: -107, z: -98 },
  { id: 'tree-palace-band', x: -72, z: -132 },
  { id: 'volupta', x: 0, z: -72 },
  { id: 'lectio', x: 248, z: -142 },
  { id: 'spawn', x: 0, z: 42 },
];
export function zoneSwitch(currentId, x, z, hysteresis = 20) {
  const dist = (c) => Math.hypot(x - c.x, z - c.z);
  const ranked = [...OUTDOOR_ZONES].sort((a, b) => dist(a) - dist(b));
  const nearest = ranked[0];
  const current = OUTDOOR_ZONES.find((c) => c.id === currentId);
  if (!current) return { zone: nearest.id, changed: true, shadowRefresh: true };
  // 遲滯：新區須比目前區近 hysteresis 米才切，邊界不抖。
  if (nearest.id !== current.id && dist(nearest) < dist(current) - hysteresis) {
    return { zone: nearest.id, changed: true, shadowRefresh: true };
  }
  return { zone: current.id, changed: false, shadowRefresh: false };
}
const SHADOW_KEEP = new Set(['landmark', 'structure', 'terrain']);
export function shadowCaster({ kind = 'decoration', transparent = false } = {}, tier = 'desktop') {
  if (transparent) return false;
  if (SHADOW_KEEP.has(kind)) return true;
  return geometryTier(tier).shadowDecoration;
}
export function applyShadowList(root, tier = 'desktop') {
  let kept = 0, dropped = 0;
  root?.traverse?.((o) => {
    if (!o.isMesh) return;
    const kind = o.userData?.shadowKind || 'decoration';
    const cast = shadowCaster({ kind, transparent: !!o.material?.transparent }, tier);
    if (o.castShadow && !cast) dropped++;
    if (cast) kept++;
    o.castShadow = cast;
  });
  return { kept, dropped };
}
// 西南驗收機位：西南看東北，Tribula＋樹宮 expansion band 同框；預算沿用 800 不放寬。
export const SOUTHWEST_VIEW = {
  name: 'tribula-southwest',
  query: 'menu=off&time=noon',
  camera: { position: [-152, 20, -58], target: [-78, 6, -122] },
  budgets: { desktop: { draw_calls: 800 }, phone: { draw_calls: 800 } },
};
// 黑斗篷旅人：裝飾 only，零碰撞、零互動、零數值；低面數，mobile/eco 不投陰影。
export const BLACK_CLOAK_TRAVELER = { x: -84, z: -124, decorationOnly: true };
export function buildBlackCloakTraveler(THREE, scene, { tier = 'desktop', groundAt = () => 0 } = {}) {
  const g = new THREE.Group();
  const y = groundAt(BLACK_CLOAK_TRAVELER.x, BLACK_CLOAK_TRAVELER.z);
  const cloak = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.7, scaledSegments(8, tier, 5)),
    new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.9 }),
  );
  cloak.position.y = 0.85;
  cloak.userData.shadowKind = 'decoration';
  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, scaledSegments(10, tier, 6), scaledSegments(8, tier, 5)),
    new THREE.MeshStandardMaterial({ color: 0x1d2028, roughness: 0.85 }),
  );
  hood.position.y = 1.72;
  hood.userData.shadowKind = 'decoration';
  g.add(cloak, hood);
  g.position.set(BLACK_CLOAK_TRAVELER.x, y, BLACK_CLOAK_TRAVELER.z);
  g.name = 'black-cloak-traveler-decoration';
  applyShadowList(g, tier);
  scene?.add?.(g);
  return g;
}
