# site-demo
GitHub Pages project named “site-demo.” It should be static or normal one which supports CSS, JavaScript, and a simple database, and the entire website should fit within a single folder, except for images and other media assets. The project should allow multiple projects with different names to share the same URL, with pages added gradually.

# site-demo 規劃步驟

## 先確認網址形式

repo 取名 `site-demo` 時，GitHub 會把它當成專案站，網址是 `https://<你的帳號>.github.io/site-demo/`。所有頁面都在 `/site-demo/` 底下，所以全站的路徑都要用**相對路徑**，不要寫 `/css/style.css` 這種開頭是斜線的路徑，否則會找不到檔案。

## 步驟 1：建立 repo 並開啟 Pages

1. 在 GitHub 建立公開 repo，命名為 `site-demo`。
2. 進入 Settings → Pages，Source 選 `Deploy from a branch`，Branch 選 `main` 和 `/ (root)`。
3. 等一兩分鐘，網址就會上線。

## 步驟 2：規劃資料夾結構

```
site-demo/
├─ index.html        首頁，列出所有專案
├─ 404.html          找不到頁面時顯示
├─ .nojekyll         讓 GitHub 不用 Jekyll 處理，檔案原樣上線
├─ README.md
├─ pages/            所有專案頁面都放這裡，只有這一個資料夾
├─ data/             JSON 資料庫
└─ assets/
   ├─ css/           共用樣式
   ├─ js/            共用腳本
   ├─ img/           圖片，之後可依專案分子資料夾
   └─ objects/       物件素材，依類別分，例如 icons、audio、models
```

頁面和程式碼集中在 `pages/`、`data/`、`assets/css`、`assets/js`，圖片與素材另外分類放，專案多了也不會亂。

## 步驟 3：訂出多專案的命名規則

- 每個專案一個檔案：`pages/<專案名>.html`，例如 `pages/blog.html`、`pages/todo.html`。
- 專案名一律用小寫英文、數字與連字號，不用空格和中文，避免網址出問題。
- 專案變大時，再升級成 `pages/<專案名>/` 資料夾，裡面放 `index.html`，原本的網址不用改。
- 專案專屬的圖片放 `assets/img/<專案名>/`，專屬的素材放 `assets/objects/<類別>/`。

## 步驟 4：用 JSON 當簡單資料庫

- `data/projects.json` 是專案登記表，記錄名稱、標題、簡介、路徑、建立日期。首頁讀它自動產生專案列表，新增專案只要加一筆資料。
- 每個專案可以有自己的資料檔，例如 `data/blog.json`，頁面用 `fetch()` 讀取。
- 在 `assets/js/` 放一支共用的小工具，統一處理讀取 JSON 與錯誤訊息，各頁面共用。

GitHub Pages 是靜態主機，JSON 檔只能讀，不能由訪客寫入。要寫入資料有三種做法：

| 需求 | 做法 |
|---|---|
| 只有開發者更新資料 | 直接修改 JSON 再 commit，最簡單 |
| 每位訪客各自保存設定或紀錄 | 用瀏覽器的 `localStorage`，資料只存在那位訪客的瀏覽器 |
| 所有訪客共用、可寫入的資料 | 接外部服務，例如 Supabase 或 Firebase，等真的需要再加 |

## 步驟 5：新增專案的固定流程

1. 複製一份頁面範本，存成 `pages/<新專案名>.html`。
2. 在 `data/projects.json` 加一筆登記。
3. 圖片與素材放進對應的分類資料夾。
4. commit 並 push，一兩分鐘後首頁就會出現新專案。

## 步驟 6：在本機預覽

直接雙擊開啟 HTML 時，`fetch()` 讀不到 JSON。請在專案資料夾執行 `python -m http.server 8000`，再開 `http://localhost:8000/`。

## 步驟 7：注意容量限制

GitHub Pages 官方建議站台大小在 1 GB 以內，流量每月約 100 GB。圖片是最容易超出的部分，上傳前先壓縮，影片和大型素材建議放別處再嵌入。

需要的話，我可以接著幫你產生這個骨架：首頁、範本頁、共用 CSS 和 JS，以及 JSON 範例，打包成可直接上傳的資料夾。
