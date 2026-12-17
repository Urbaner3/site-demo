---
name: render
description: Input-first reader template - paste text/Markdown/HTML or upload txt/md/html/docx/pdf, then read with font size, three themes, serif/sans, progress bar, reading time, paragraph jump menu and autosaved draft
license: MIT
compatibility: opencode
metadata:
  audience: maintainers
  stack: static-html-css-js
  page: pages/render.html
  data: data/render-sample.json
---

## What I do

- 提供「先輸入、再閱讀」的閱讀器模板：單頁兩個檢視（輸入檢視／閱讀檢視）由 JS 切換，不換頁。
- 輸入來源：貼上文字、`.txt`、`.md`／`.markdown`、`.html`／`.htm`、`.docx`、`.pdf`。
- 閱讀功能：字級 14–28、淺色／米色／深色三主題、黑體／宋體、閱讀進度條、預估閱讀時間、段落／章節跳轉選單、RWD。
- 所有解析都在瀏覽器端完成，檔案不會上傳；草稿與偏好存在 `localStorage`。

## When to use me

- 要修改閱讀器模板、輸入表單、格式解析、主題／字級／字體、段落跳轉或草稿保存時載入。
- 要沿用這個模板給其他頁面、或排查 DOCX／PDF／Markdown 顯示問題時載入。

## 檔案結構

- `pages/render.html` — 頁面骨架：輸入表單＋閱讀工具列＋文章容器，僅引用共用 CSS/JS。
- `assets/css/reader.css` — 閱讀器全部樣式（輸入／閱讀兩檢視、三主題、RWD）。
- `assets/js/reader.js` — ES module：解析格式、過濾 HTML、產生目錄、偏好與草稿、閱讀進度。
- `data/render-sample.json` — 示範文章（`title`＋`markdown`），由「載入示範文章」按鈕 fetch。
- `assets/js/vendor/` — 本地套件（上線不切 CDN，測試與正式一致）：
  - `marked/marked.esm.js`（18.4.2，MIT）
  - `dompurify/purify.es.mjs`（3.5.1，Apache-2.0 / MPL-2.0）
  - `mammoth/mammoth.browser.min.js`（1.13.1，BSD-2-Clause；DOCX 才動態載入）
  - `pdfjs/pdf.min.mjs`、`pdf.worker.min.mjs`、`cmaps/`、`standard_fonts/`、`wasm/`、`iccs/`（6.5.438，Apache-2.0；PDF 才動態載入）

## 格式處理管線

所有格式最後都轉成**過濾後的安全 HTML 片段**，再放入 `#content` 顯示（不把 HTML／DOCX 強轉 Markdown；mammoth 的 Markdown 輸出已被官方標記 deprecated）。

- 貼上文字：自動偵測開頭是否為 HTML 區塊；是的話走 HTML 過濾，否則 `marked.parse(..., { gfm: true, breaks: true })`。
- `.txt`：純文字跳脫後以空行切段落，單換行轉 `<br>`。
- `.md`／`.markdown`：Markdown 解析。
- `.html`／`.htm`：直接過濾 HTML。
- `.docx`：動態載入 mammoth；圖片轉換器回空 `src`，後續一律換成文字 `[圖片]`（有 alt 則 `[圖片：alt]`），不嵌入 base64。
- `.pdf`：動態載入 PDF.js，僅用 `getTextContent()` 擷取文字；依 y 座標分行、x 排序、行距判斷段落，CJK 行間不插入空格。無文字（掃描檔）或密碼保護會顯示錯誤；雙欄／表格順序仍可能錯亂。

## 安全與防護

- `DOMPurify.sanitize()` 使用白名單設定：禁止 `style/script/iframe/object/embed/form/input/svg/math` 等，禁止 `style/class/id/src/srcset/target` 等屬性，`ALLOW_DATA_ATTR: false`。
- 過濾後把 `img`／`picture` 換成文字佔位 `[圖片]`（含 alt），不載入外部圖片。
- 連結加上 `rel="noopener noreferrer"`；Markdown、HTML、DOCX 產出一律先過濾才插入頁面。
- 檔案上限 10 MB；支援清單：`.txt .md .markdown .html .htm .docx .pdf`（不支援舊 `.doc`）。

## 標題與段落跳轉

- 標題優先序：使用者輸入的標題 → 文件第一個 `<h1>`（會從內容移除）→ `未命名文件`。
- 跳轉選單：優先用文件內 `h1/h2/h3`；若完全沒有標題，改用各段落開頭文字（前 24 字），至少 2 段才顯示。
- 最多 `MAX_TOC_ITEMS = 60` 項；每項產生 `id="sec-N"` 與 `.scroll-target`，CSS `scroll-margin-top` 避開 sticky 工具列。
- 選單在 sticky 工具列內展開（`#toc-panel`），點擊以 `scrollIntoView()` 平滑捲動並自動收合。

## 偏好與草稿（localStorage）

- 偏好 key：`site-demo:reader:prefs`（相容讀取舊 key `reader-prefs`）；內容 `{ fs, theme, font, autosave }`。
- 草稿 key：`site-demo:reader:draft`；內容 `{ view, inputTitle, title, raw, html, format, formatLabel, savedAt }`。
- 自動保存預設開啟，可用核取方塊關閉（會清除草稿）；另有「清除草稿」按鈕；內容字元上限 `MAX_DRAFT_CHARS = 200000`，超過或 quota 失敗會顯示提示。
- 只存文字／過濾後 HTML，不存 PDF、DOCX 二進位或圖片。注意 `localStorage` 約 5 MB，且同一 GitHub 帳號下的 `github.io` 頁面共用配額。
- 重新載入時：草稿 `view === "reader"` 且有 `html` 會還原閱讀畫面；否則還原輸入欄位。`view` 為輸入時由 `showInputView()` 顯示。
- 跨網域（例如 `file://`）會導致 fetch/ES module 失敗；本機請用 HTTP 伺服器。

## 閱讀行為

- 字級夾在 14–28，預設 18，套用 `--fs` 於 `[data-theme]` root；輸出按鈕 `aria-pressed`。
- 主題用 `[data-theme=light|sepia|dark]` 的 CSS 變數；字體用 `[data-font=sans|serif]`。
- 閱讀時間：`Math.max(1, Math.round(textLength / 400))`。
- 進度條 `#bar` 依 `scrollY / (scrollHeight - innerHeight)` 更新；輸入檢視時隱藏。
- PDF.js 的 `cMapUrl`、`standardFontDataUrl`、`wasmUrl`、`iccUrl` 與 worker 路徑都必須維持相對 `assets/js/vendor/pdfjs/`（以 `import.meta.url` 解析），不可改成開頭斜線或外部 CDN。

## 已知限制與注意

- PDF 僅文字型；掃描影像檔會報錯；CJK 斷行、多欄、表格順序可能不完美。
- 圖片一律顯示 `[圖片]` 文字佔位，等後續再決定是否顯示。
- 舊版 `pages/render.html` 的絕對路徑圖片與 `<head>` 內 `<img>` 已移除；原文章內容改存 `data/render-sample.json`。
- 修改後請用 `python -m http.server 8000` 開 `http://localhost:8000/pages/render.html` 測試，並以 LibreOffice 產生 `.docx`／`.pdf` 樣本驗證上傳流程。
