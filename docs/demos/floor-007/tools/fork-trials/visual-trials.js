// F007 fork 試批1：texkit / PMREM / 靜態AO / lamp光場 / 描邊，逐項旗標。
// 不開上游 PR 的本地試驗模組；預設行為不變，?trial= 逐項開啟。
// 授權：未選定 asset id 的材質不下載、不啟用外部貼圖，只走程序化 fallback 驗管線。

export const TEXKIT_REGISTRY = {
  marble: { status: 'asset_missing', source: null, assetId: null, url: null, sha256: null,
    maps: ['diff', 'nor', 'rough'], fallback: 'procedural-canvas' },
  metal: { status: 'existing_floor001', source: '../floor-001/textures/pbr/dark_iron',
    assetId: 'dark_iron', url: null, sha256: null, // 授權逐檔未在本試驗核，正式施工前補 manifest
    maps: ['diff', 'nor', 'rough'], fallback: 'canvas-plain' },
  wood: { status: 'asset_missing', source: null, assetId: null, url: null, sha256: null,
    maps: ['diff', 'nor', 'rough'], fallback: 'procedural-canvas' },
  plaster: { status: 'existing_floor001', source: '../floor-001/textures/pbr/plaster',
    assetId: 'plaster', url: null, sha256: null, maps: ['diff', 'nor', 'rough'], fallback: 'canvas' },
  stone: { status: 'existing_floor001', source: '../floor-001/textures/pbr/castle_stone',
    assetId: 'castle_stone', url: null, sha256: null, maps: ['diff', 'nor', 'rough'], fallback: 'canvas' },
  roof: { status: 'existing_floor001', source: '../floor-001/textures/pbr/roof',
    assetId: 'roof', assetIdNote: 'roof', url: null, sha256: null, maps: ['diff', 'nor', 'rough'], fallback: 'canvas-plain' },
};

// manifest 完整性：外部資產啟用前必填，缺一即擋（回傳缺欄清單）。
export function manifestGaps(entry) {
  if (entry.status === 'asset_missing') return ['assetId', 'url', 'sha256'];
  return ['url', 'sha256'].filter((k) => !entry[k]);
}

export function parseVisualFlags(search = '') {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const trial = new Set((q.get('trial') || '').split(',').map((s) => s.trim()).filter(Boolean));
  const off = (name) => q.get(name) === '0';
  const texkitParam = q.get('texkit'); // 0 | marble | metal | wood | all
  return {
    // 既有 PBR 預設開（不改現行行為），?texkit=0 全關、指定材質只開該項
    texkit: texkitParam === '0' ? new Set()
      : texkitParam && texkitParam !== 'all' ? new Set([texkitParam])
      : new Set(['plaster', 'stone', 'metal', 'roof', ...(trial.has('texkit') ? ['marble', 'wood'] : [])]),
    pmrem: !off('pmrem'),                       // 既有預設開，?pmrem=0 關
    ao: trial.has('ao') && !off('ao'),          // 新項預設關
    lamp: trial.has('lamp') && !off('lamp'),
    outline: trial.has('outline') && !off('outline'),
  };
}

// lamp 光場：以距離衰減取代即時 PointLight 的試驗模型（純函數，可測）。
export function lampFieldIntensity(x, z, lamps) {
  let sum = 0;
  for (const l of lamps) {
    const d2 = (x - l.x) ** 2 + (z - l.z) ** 2;
    sum += (l.intensity ?? 1) / (1 + d2 / ((l.radius ?? 12) ** 2));
  }
  return sum;
}

// 靜態 AO 接觸影強度：貼地最深、離地漸消（純函數）。
export function aoFactor(heightAboveGround, radius = 1) {
  const t = Math.max(0, Math.min(1, heightAboveGround / (radius * 2)));
  return (1 - t) ** 2;
}

// 程序化 marble/wood canvas（管線驗證用，非正式資產；零下載、零授權項）。
export function proceduralTexkitCanvas(kind, size = 256) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  if (kind === 'marble') {
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, size, size);
    g.strokeStyle = 'rgba(150,145,135,.55)';
    for (let i = 0; i < 22; i++) {
      g.lineWidth = 0.6 + (i % 4) * 0.5; g.beginPath();
      let x = (i * 53) % size, y = 0; g.moveTo(x, y);
      while (y < size) { y += 16; x += Math.sin(y * 0.05 + i) * 9; g.lineTo(x, y); }
      g.stroke();
    }
  } else { // wood
    g.fillStyle = '#8a6847'; g.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      g.fillStyle = `rgba(${90 + ((y * 7) % 40)},${62 + ((y * 5) % 28)},38,.55)`;
      g.fillRect(0, y, size, 2);
    }
  }
  return c;
}

// 靜態 AO：instanced 接觸影圓盤，整批 1 draw call。
export function addStaticAO(THREE, scene, spots) {
  const geo = new THREE.CircleGeometry(1, 20);
  const matAO = new THREE.MeshBasicMaterial({ color: 0x1a2226, transparent: true, opacity: 0.32, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, matAO, spots.length);
  const d = new THREE.Object3D();
  spots.forEach((s, i) => {
    d.position.set(s.x, (s.y ?? 0) + 0.02, s.z);
    d.rotation.set(-Math.PI / 2, 0, 0);
    d.scale.setScalar(s.radius ?? 1.2);
    d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  im.renderOrder = 1; scene.add(im);
  return { mesh: im, drawCalls: 1, count: spots.length };
}

// lamp 光場：instanced additive 光暈盤取代逐燈 PointLight，整批 1 draw call。
export function addLampField(THREE, scene, lamps) {
  const geo = new THREE.CircleGeometry(1, 24);
  const matLamp = new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0.28,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, matLamp, lamps.length);
  const d = new THREE.Object3D();
  lamps.forEach((l, i) => {
    d.position.set(l.x, (l.y ?? 0) + 0.05, l.z);
    d.rotation.set(-Math.PI / 2, 0, 0);
    d.scale.setScalar(l.radius ?? 6);
    d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  im.renderOrder = 2; scene.add(im);
  return { mesh: im, drawCalls: 1, count: lamps.length,
    note: '試驗不關既有 PointLight；正式版量測時以 ?lamp=1 同時降 brazier intensity 對照' };
}

// 描邊：inverted hull，只給指定 root（主角/具象 NPC），非全場景（avoid 清單）。
export function addOutline(THREE, root, { thickness = 0.02, color = 0x20242a } = {}) {
  const matOutline = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  let count = 0; const added = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.__outline) return;
    const shell = new THREE.Mesh(o.geometry, matOutline);
    shell.scale.setScalar(1 + thickness);
    shell.userData.__outline = true;
    o.add(shell); added.push(shell); count++;
  });
  return { count, drawCalls: count, remove() { added.forEach((s) => s.parent?.remove(s)); } };
}
