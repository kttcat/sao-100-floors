// 第 7 層背包：數量規則接共用 S17 createInventory，本檔只管存檔遷移與持久化。
// 新格式存 f007.bag.v1（{ id: 數量 }）；舊格式 f007_bag_v1（ID 字串陣列）只讀遷移、不刪除，
// 遷移後舊鍵保留作備份。未知 ID 原樣保留數量（不丟棄），非字串或空字串視為損壞資料丟棄。
import { createInventory } from '../../shared/life-skills/life-skills.js';

export const BAG_KEY = 'f007.bag.v1';
export const LEGACY_BAG_KEY = 'f007_bag_v1';

/** 舊存檔陣列 → 數量表：重複 ID 累計，未知 ID 保留，非字串丟棄。 */
export function migrateLegacyBag(raw) {
  const counts = {};
  if (!Array.isArray(raw)) return counts;
  for (const id of raw) {
    if (typeof id !== 'string' || !id) continue;
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

function parseStored(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function sanitizeCounts(raw) {
  const counts = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return counts;
  for (const [id, n] of Object.entries(raw)) {
    if (id && Number.isSafeInteger(n) && n > 0) counts[id] = n;
  }
  return counts;
}

/**
 * 建立背包。storage 可注入（測試用），預設 localStorage，存取失敗靜默降級為本次工作階段。
 * 回傳共用 inventory 介面（count/add/remove/toJSON）加 has 與 save。
 */
export function createBag(storage) {
  const store = storage ?? (() => {
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
  })();
  let initial = {};
  let migrated = false;
  try {
    const current = store?.getItem(BAG_KEY);
    if (current != null) {
      initial = sanitizeCounts(parseStored(current));
    } else {
      const legacy = store?.getItem(LEGACY_BAG_KEY);
      if (legacy != null) { initial = migrateLegacyBag(parseStored(legacy)); migrated = true; }
    }
  } catch { initial = {}; }
  const inventory = createInventory(initial);
  const save = () => {
    try { store?.setItem(BAG_KEY, JSON.stringify(inventory.toJSON())); } catch {}
  };
  if (migrated) save();
  return {
    count: inventory.count,
    has: (id) => inventory.count(id) > 0,
    add(id, n = 1) { const ok = inventory.add(id, n); if (ok) save(); return ok; },
    remove(id, n = 1) { const ok = inventory.remove(id, n); if (ok) save(); return ok; },
    toJSON: inventory.toJSON,
    save,
  };
}
