// F007 唯讀測試入口（fork 試驗，未進正式 PR）
// 借 F043 ab_gate 形狀：固定機位 + 同條件對比，樓層只加唯讀入口，不改玩法/存檔。
// 用法：?view=v1|v2|hall（等同既有 ?proof=）或 #view=v2 / #v2；自動 SKIP menu+loading。
// 回滾：不帶 view/proof/hash 即現行行為；?view=off 明確關閉。
export const TEST_VIEWS = ['v1','v2','v3','v4','v5','v6','v7','v8','v9','v10','v11','v12','v13','v14','v15','v16','v17','v18','v19','v20','v21','hall'];
export function parseTestEntry(search = '', hash = '') {
  const p = new URLSearchParams(search);
  let view = p.get('view') || p.get('proof');
  if (!view && hash) {
    const h = hash.replace(/^#/, '');
    const hp = new URLSearchParams(h.includes('=') ? h : `view=${h}`);
    view = hp.get('view');
  }
  if (!view || view === 'off' || !TEST_VIEWS.includes(view)) return null;
  return { view, skipMenu: true, skipLoading: true, clean: true, perf: p.get('perf') === '1' };
}
