---
name: rule-simulator
description: Altitude and audio naming rule simulator - airline/altitude triggers with AUTO/MANUAL modes and event log at pages/rule-simulator.html
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  stack: static-html-css-js
  page: pages/rule-simulator.html
---

## What I do

- 模擬飛行高度與客艙音檔命名規則：拖曳高度滑桿或點測試點，依規則觸發對應音檔。
- 支援 4 家航空（`AIRLINES`）、8 種廣播類別（`CATEGORIES`）、可即時改閾值的規則表、`AUTO`/`MANUAL` 模式、一鍵全航段模擬、事件紀錄。
- 觸發時用 Web Audio 播放提示音（`playCabinChime()`），音檔名格式為 `${folder}_${suffix}`。

## When to use me

- 要調整高度觸發規則、航空公司、音檔命名、模擬腳本或事件紀錄時載入。
- 這是單檔自包含頁面，狀態全在 JS，不讀 JSON。

## 檔案與資料

- 全部在 `pages/rule-simulator.html`：`<style>` + HTML + 單一 `<script>`。
- `AIRLINES`：每家含 `code`、`name`、`folder`、`primary`、`accent`。
- `CATEGORIES`：8 類，含 `key`、`short`、`title`、`suffix`（如 `boarding.mp3`）。
- `state.rules`：每條含 `id`、`category`、`dir`（`ASCENDING`/`DESCENDING`）、`target`、`hyst`（遲滯）、`enabled`。

## 核心邏輯

- `updateAltitude(newAlt, trend)` — 夾在 0–42000、更新趨勢、處理遲滯解除、`AUTO` 模式比對穿越條件後觸發。
- `triggerTrack(catKey, source)` — 組出音檔名、播放提示音、寫入 `state.logs`、`render()`。
- `jumpAlt()` / `stepAlt()` / `setMode()` / `selectAirline()` / `resetLeg()` / `toggleDemo()` — 操作入口。
- `render()` — 重繪按鈕、HUD、規則表、事件紀錄。

## 修改建議

- 改音檔命名：調整 `CATEGORIES` 的 `suffix` 與 `triggerTrack()` 內 `${al.folder}_${cat.suffix}`。
- 加規則：在 `state.rules` 新增一筆，`render()` 會自動產生可改閾值的 UI。
- 遲滯 `hyst` 用來避免高度在閾值附近抖動重複觸發，調規則時注意方向（爬升/下降）與 target 的搭配。
