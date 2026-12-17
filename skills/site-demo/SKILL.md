---
name: site-demo
description: General conventions for the site-demo GitHub Pages project - folder layout, relative paths, multi-project naming, JSON data, and local preview
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  stack: static-html-css-js-github-pages
  root: ~/site-demo
---

## What I do

- 說明 `~/site-demo` 這個 GitHub Pages 專案站的整體規則：資料夾結構、相對路徑、多專案命名、JSON 資料庫、本機預覽。
- 所有 4 個頁面專案（`demo`、`cockpit-overlay-player`、`rule-simulator`、`render`）共用這套規則。

## When to use me

- 要新增專案、改共用樣式/腳本、調整 `data/projects.json`、或修正全站路徑時載入。
- 不確定檔案該放哪個資料夾、或路徑該不該用開頭斜線時載入。

## 核心規則

- 這是**專案站**，網址為 `https://<帳號>.github.io/site-demo/`。全站路徑一律用**相對路徑**，禁止 `/css/style.css` 這種開頭斜線寫法。
- 每個專案一個頁面：`pages/<專案名>.html`（小寫英文、數字、連字號，不用空格或中文）。
- 專案變大再升級為 `pages/<專案名>/index.html`，網址不變。
- 專案專屬圖片放 `assets/img/<專案名>/`，素材放 `assets/objects/<類別>/`。

## 資料夾結構

```
site-demo/
├─ index.html        首頁，讀 data/projects.json 自動列出專案
├─ 404.html          找不到頁面
├─ .nojekyll         停用 Jekyll，檔案原樣上線
├─ pages/            所有專案頁面
├─ data/             JSON 資料庫
├─ assets/
│  ├─ css/           共用樣式 style.css、reader.css
│  ├─ js/            共用腳本 site.js / index.js / reader.js
│  │  └─ vendor/     本地第三方套件（marked、dompurify、mammoth、pdfjs）
│  ├─ img/           圖片
│  └─ objects/       物件素材（icons、audio、models…）
└─ skills/           各專案 skill 說明（本資料夾）
```

## JSON 資料庫

- `data/projects.json`：專案登記表，欄位 `name`、`title`、`description`、`path`、`created`。首頁 `assets/js/index.js` 讀它自動產生列表，新增專案只要加一筆。
- 每個專案可自有資料檔（如 `data/demo.json`），頁面用 `fetchJSON()` 讀取。
- `assets/js/site.js` 提供共用 `fetchJSON(url)` 與 `showError(container, message)`，各頁面 `import` 使用。
- GitHub Pages 只能讀 JSON。需要寫入時：開發者改 JSON 再 commit；訪客個人資料用 `localStorage`；共用可寫資料接 Supabase/Firebase。

## 新增專案流程

1. 複製頁面範本，存成 `pages/<新專案名>.html`。
2. 在 `data/projects.json` 加一筆登記。
3. 圖片/素材放進對應分類資料夾。
4. commit 並 push，一兩分鐘後首頁出現新專案。

## 本機預覽

直接雙擊 HTML 時 `fetch()` 讀不到 JSON。請在專案根目錄執行：

```bash
python -m http.server 8000
# 開 http://localhost:8000/
```

## 注意事項

- GitHub Pages 建議站台 ≤ 1 GB、流量約 100 GB/月；圖片上傳前先壓縮。
- 不要使用絕對本機路徑（例如 `/home/...`），在 Pages 上會失效。
- 第三方程式庫放 `assets/js/vendor/`，測試與正式使用同一份本地檔案，不切 CDN；保留各套件 LICENSE。
- 頁面需在 HTTP 伺服器下執行 ES module 與 fetch（例如 `python -m http.server 8000`）。
- 閱讀器模板（`pages/render.html`）的詳細規則見 `skills/render/SKILL.md`。
