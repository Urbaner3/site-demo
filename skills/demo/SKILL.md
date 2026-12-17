---
name: demo
description: The demo project - minimal template showing shared CSS/JS and JSON data usage at pages/demo.html
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  stack: static-html-css-js
  page: pages/demo.html
  data: data/demo.json
---

## What I do

- `demo` 是示範專案，也是**新增專案的頁面範本**：示範如何用共用 `style.css`、`site.js` 與 JSON 資料。
- 頁面用 `fetchJSON()` 讀 `data/demo.json`，把 `title` 與 `items` 清單渲染到頁面。

## When to use me

- 要建立新專案、或想看最小可用頁面結構時載入。
- 要改示範內容、`data/demo.json` 資料格式時載入。

## 檔案

- `pages/demo.html` — 頁面本體，`<script type="module">` 內 `import { fetchJSON, showError } from "../assets/js/site.js"`。
- `data/demo.json` — 格式：`{ "title": "...", "items": [ { "label": "...", "value": "..." } ] }`。
- 樣式來自 `assets/css/style.css`（相對路徑 `../assets/css/style.css`）。

## 行為

- 成功：設定 `#demo-title` 文字，並用 `list.replaceChildren(...)` 產生 `<li>`。
- 失敗：呼叫 `showError()` 顯示錯誤訊息，並移除清單。

## 作為範本新增專案

1. 複製 `pages/demo.html` 為 `pages/<新專案名>.html`。
2. 建立 `data/<新專案名>.json` 並修改 fetch 路徑。
3. 在 `data/projects.json` 加一筆登記。
4. 用 `python -m http.server 8000` 預覽確認 fetch 正常。
