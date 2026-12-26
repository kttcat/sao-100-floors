# F007 測試入口 fork 準備（2026-12-26）

結論：唯讀入口 patch 存證，未套正式樹、未開上游 PR（#901 佔 demos 額度）。

## 現況（已核）
- 既有 `?proof=v1..v21|hall` 固定機位（batch1 index.html 副本 L3555-3590）、proof 時 menu 繞過（L498）、loading 繞過（L343）、`?time=` 固定時段、hall 進大廳。
- F043 ab_gate：`docs/demos/floor-043/tools/ab_gate.py`，同機位新舊對比、變慢擋、畫面變等人核；本入口借其「固定機位對比」形狀，不搬 code。

## 新增形狀
- `?view=v1|v2|hall` 等同 proof；`#view=v2` / `#v2` hash 跳機位；自動 SKIP menu+loading；`window.__F007_TEST_ENTRY__` 供自動化讀。
- 回滾：不帶參數即現行；`?view=off` 不啟用（patch 形狀待套用時核 off 邊界）。
- 唯讀：不寫存檔、不改玩法、不改數值。

## 驗證
- `test-entry.js` 解析邏輯 node 測試（見 test-output）。
- patch 三錨點對 batch1 副本原文核對。

## 未驗
- patch 未套樹/未瀏覽器截圖、hash 變更即時跳機位（現形狀只載入時讀）、F043 作者打招呼、ab_gate 對比實跑、iPhone。
