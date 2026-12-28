# Floor-007 雙天空／三霧去重準備

狀態：準備中。本分支只做盤點與可回滾旗標設計，尚未刪改執行期程式碼，未開 upstream PR。

## 現況盤點（fork main fbb82f8，2026-12-28 核查）

### 雙天空
- `index.html` 先以 `scenery.js` 的 `buildSky(scene)` 建立 `skyFx` 漸層天穹，作即時 fallback。
- 之後 idle 載入共用 `../../shared/sky/aincrad-sky.js` 的 `AincradSky`（preset `floor-007`）；成功時 `skyFx.sky.visible = false`，失敗時恢復顯示。`?sky=off` 或 eco 模式不載入共用天空。
- 動畫迴圈：共用天空 ready 時 `sharedSky.update(...)`，否則 `skyFx.update(...)`；`applySkyTime` 同時寫 `scene.background`、`scene.fog.color`、`skyFx.setNight(...)` 與共用天空時鐘。

### 三霧
1. `index.html` 的線性 `scene.fog = new THREE.Fog(0xc4e2ea, 150, 420)`，顏色隨時段與底盤同步。
2. 共用天空 preset `docs/shared/sky/presets/floor-007.json` 的 `fog.density = 0.00022` 與 `horizonHaze = 0.3`（`AincradSky.applyLighting` 會把 density 寫成 `FogExp2`，但 floor-007 目前未見呼叫該方法，須在刪改前實測確認）。
3. 遠景手動霧化：`distant.setHaze(scene.fog.color)`，另有 scenery／boss 等材質以 `fog: false` 局部豁免。

## 可回滾旗標（刪改前置條件）

- 新增單一旗標 `?skyfog=single|legacy`：預設 `legacy`（現況不變），`single` 才啟用去重路徑。
- `single` 路徑目標：只保留 `AincradSky` 為天空來源（`skyFx` 改為載入失敗才建立，或建立後 dispose 而非僅 `visible=false`）；只保留一個霧來源（`scene.fog` 為權威，preset density／horizonHaze 與 `distant.setHaze` 二擇一併記錄理由）。
- 回滾：URL 改回 `?skyfog=legacy` 即恢復現況；旗標驗證通過前不得移除 legacy 路徑，移除須另一個 commit，可單獨 revert。
- 驗收：`legacy`／`single` 各截圖比對日夜、eco、`?sky=off`、共用天空載入失敗四種情境，並確認無雙天穹殘留與霧色跳變。

## Parked（2026-12-28）

- 狀態：proposal parked；uyu 於 2026-12-28 核准 option a：保留本分支（keep branch），不繼續推進、不開 PR。
- 理由：`skyFx` 是 eco／共用天空載入失敗（load-fail）時的 fallback；共用天空成功時它已 hidden、0 draw，刪除不省 FPS，僅省約 37 行。
- 三霧角色不同（線性 `scene.fog`、共用天空 preset 的 fog／horizonHaze、遠景手動霧化），非單純重複，貿然合併的風險大於收益。
