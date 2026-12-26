# combat 純核心原型（fork 試驗，2026-12-26）

uyu 2026-12-26 08:38「fork試b+c都試，不開PR」。本目錄為 c 試驗：純邏輯核心原型。
不接 demo、不佔 docs/demos 額度、不開 PR。

- `combat-core.mjs`：無 DOM/three/計時器，時間注入；telegraph / parryWindow /
  posture / postMotionLock / cancel 介面形狀（草案 2026-12-25）。
- `combat-core.test.mjs`：node:test 9 項，含 post_motion 不可取消 invariant 窮舉。
- 數字停放：window/cooldown/coeff/threshold 全由呼叫端注入，無預設調校值；
  測試值僅驗形狀。
- S43/S32 邊界未定（取代/包裝/並存待拍）：本原型不接既有模組、不重複建設；
  上游查無 docs/shared/combat（2026-12-26 search_code 0 命中），
  ground-warn 已存在，telegraph 渲染沿用其介面。
- slowmo vs hitStop 疊加規則未定，`resolveTimeScale` 明示 unresolved。
- AlanAI 為 combat 工程 owner；本原型供核對介面形狀，正式施工序不變
  （畫面第一批後，待 uyu 拍時機）。
