---
name: cockpit-overlay-player
description: Cockpit game screen with draggable floating music player - self-contained page with Web Audio synthesized tracks at pages/cockpit-overlay-player.html
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  stack: static-html-css-js-web-audio
  page: pages/cockpit-overlay-player.html
---

## What I do

- 單一自包含頁面：飛機駕駛艙遊戲畫面 + 可拖曳的懸浮音樂播放視窗。
- 用 Web Audio API **即時合成** 3 首客艙音樂（無外部音檔），支援播放/暫停、上一首/下一首、音量、進度、等化器動畫。
- 支援橫向駕駛艙 / 直向手機兩種視角，以及日/夜航切換。

## When to use me

- 要調整懸浮播放器、音樂合成、拖曳、視角或日夜模式時載入。
- 這個頁面不讀 JSON、狀態全在 JS 內，不要套用 `site.js` 的 fetch 流程。

## 檔案與結構

- 全部在 `pages/cockpit-overlay-player.html`：`<style>` + HTML 骨架 + 單一 `<script>`。
- 音樂資料在 `TRACKS` 陣列（`id`、`airline`、`title`、`short`、`bpm`、`wave`、`chords`、`melody`、`color`、`accent`）。
- 主要狀態：`audioCtx`、`currentTrackIdx`、`isPlaying`、`stepTimer`、`stepIndex`、`progressPct`。

## 關鍵函式

- `ensureAudioCtx()` / `playNote()` / `tickMusic()` — 音訊初始化與逐拍合成。
- `startPlayback()` / `pausePlayback()` / `togglePlay()` — 播放控制。
- `selectTrack(idx)` / `nextTrack()` / `prevTrack()` — 曲目切換。
- `toggleDrawer()` / `minimizeOverlay()` / `restoreOverlay()` — 懸浮窗收合與膠囊還原。
- `enableDragging()` — 懸浮視窗拖曳。
- `updateFlightSim()` / `toggleGear()` / `setOrientation(mode)` / `toggleNight()` — 飛行模擬與視角。

## 修改建議

- 加曲目：在 `TRACKS` 陣列新增物件，`renderPlayerUI()` 會自動列出。
- 音訊需使用者互動後才能播放（瀏覽器 autoplay 限制），保留 `ensureAudioCtx()` 於點擊時呼叫。
- 保持單檔自包含；如需共用樣式再抽到 `assets/`，並改用相對路徑。
