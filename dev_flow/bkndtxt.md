共享閱讀功能：後端可行性討論
文件：dev_flow/bkndtxt.md
日期：2026-12-17
狀態：設計討論，尚未實作


可以，再幫我這樣設計，由一位使用者完成閱讀網頁後，產生一個五位數，讓其他人可以輸入五位數，一起閱讀文章內容。 因爲這個流程，需要在輸入頁產生一個頁面，載入其他特定使用者，產生的 javascript 資料。若是不可行，請阻止我。
+ Thought: 11.8s
先阻止你：在目前 GitHub Pages 純靜態架構下，這個流程不可行。五位數只是查詢鍵，必須有一個可供跨裝置讀寫的中央儲存空間；瀏覽器不能把某位使用者產生的 JS/HTML 寫回 GitHub Pages，localStorage 也只存在同一瀏覽器。若只是同一裝置展示，可用 localStorage 做假共享；要真正讓不同人輸入五位數閱讀，需接 Supabase、Firebase 或 Cloudflare Workers + KV/D1 等後端。另外五位數只有 10 萬組，需處理碰撞、設定有效期限，而且拿到代碼的人都能讀取內容。
# Questions
要採用哪一種共享方式？
嘗試用 json 或是其他靜態資料庫把文章內容用 markdown 或是 html 亦或是 js 儲存，再讓之後進入網址的人看到相同的內容，或是相同的草稿。考慮最小改動，或是適合的設計方法。


============================================================
結論
============================================================
不能只用 GitHub Pages 的靜態 JSON／JS 完成「使用者自動產生五位數 → 其他人跨裝置讀取」。

瀏覽器不能把某位使用者產生的內容寫回靜態站。若要做到真正的跨裝置共享，必須接一個可寫入的外部儲存，建議使用 Supabase。

============================================================
1. 本輪對話摘要
============================================================

使用者需求：
由一位使用者完成閱讀網頁後，產生一個五位數，讓其他人可以輸入五位數，一起閱讀文章內容。因為這個流程，需要在輸入頁產生一個頁面，載入其他特定使用者產生的 JavaScript 資料。若是不可行，請阻止我。

使用者補充偏好：
嘗試用 JSON 或是其他靜態資料庫把文章內容用 Markdown 或是 HTML 亦或是 JS 儲存，再讓之後進入網址的人看到相同的內容，或是相同的草稿。考慮最小改動，或是適合的設計方法。

助理回覆重點：
- 五位數只是查詢鍵，必須有跨裝置可讀寫的中央儲存。
- GitHub Pages 的 JSON／JS 是唯讀檔案，不能由瀏覽器自動新增或修改。
- 動態產生 JS／HTML 頁面在純靜態站不可行。
- localStorage 只存在同一瀏覽器，不能讓其他人看到。
- 最小可行方案：前端維持靜態，接一個外部 JSON 資料庫，推薦 Supabase REST API，不新增 SDK。

============================================================
2. 為什麼純靜態不可行
============================================================

做法：把分享文章寫入 GitHub Pages 的 JSON／JS
可行性：不可行
原因：靜態檔只能讀取；瀏覽器沒有權限寫回伺服器檔案。要新增內容必須人工 commit、部署。

做法：由前端動態產生 JS／HTML 頁面
可行性：不可行
原因：GitHub Pages 沒有伺服器執行環境，也無法在部署後新增檔案。

做法：用 localStorage 保存分享碼與文章
可行性：僅部分可行
原因：只存在產生者的瀏覽器；其他人、其他裝置看不到。

做法：前端 import 某位使用者產生的 JS 檔
可行性：不可行
原因：沒有中央對照表可把五位數對應到檔案路徑；也不能自動寫入檔案。

做法：事先準備好的靜態 JSON 分享目錄
可行性：可行但需人工
原因：可由管理者先放入 data/shares/12345.json 再部署；但無法由使用者閱讀完後自動產生。

做法：外部可寫儲存（Supabase／Firebase 等）
可行性：可行
原因：前端透過 HTTPS API 讀寫 JSON 資料；GitHub Pages 仍維持靜態。

============================================================
3. 可選方案比較
============================================================

方案：Supabase REST（推薦）
能否自動產生五位數：可以
能否跨裝置共享：可以
改動程度：小
備註：不加 SDK，前端只用 fetch；需建立免費 Supabase 專案與資料表。

方案：Firebase Firestore
能否自動產生五位數：可以
能否跨裝置共享：可以
改動程度：小至中
備註：適合已有 Google 生態；需設定規則與專案。

方案：靜態預置 JSON／JS
能否自動產生五位數：不行，需管理者 commit
能否跨裝置共享：可以（部署後）
改動程度：最小
備註：只能當作預先準備的分享目錄。

方案：同裝置 localStorage 展示
能否自動產生五位數：可以（僅本機）
能否跨裝置共享：不行
改動程度：最小
備註：適合展示流程，不符合真正跨人需求。

方案：即時同步閱讀（捲動、進度）
能否自動產生五位數：可以
能否跨裝置共享：可以
改動程度：中至大
備註：需再加 Realtime／WebSocket；與「看同一篇文章」不同需求。

推薦：Supabase REST API（最小可行）。
文章內容以 JSON 儲存在 Supabase 資料表，GitHub Pages 只負責前端；不新增後端主機，也不需要把 Supabase SDK 放進 vendor。

============================================================
4. 建議最小設計
============================================================

不需要真的產生新頁面：
- 輸入頁新增「輸入五位數分享碼」欄位；讀取後直接開啟閱讀畫面。
- 分享後的網址可設計成 pages/render.html?code=12345，由前端自動讀取。
- 閱讀工具列新增「產生分享碼」按鈕；按下後寫入一筆共享文章，顯示五位數與複製按鈕。
- 不新增第二個 HTML 頁面，維持目前的單頁雙檢視架構。

流程：
1. 使用者完成閱讀（或目前正在閱讀）後，按「產生分享碼」。
2. 前端先確保內容已通過 DOMPurify 過濾，隨機產生字串五位數（00000–99999，保留前導零）。
3. 使用 POST 寫入 Supabase shared_articles 資料表；若代碼重複（唯一鍵錯誤），重新產生並重試。
4. 其他人在輸入頁輸入五位數，或開啟 ?code=12345。
5. 前端 GET 查到文章，再次以 DOMPurify 過濾後開啟閱讀畫面；若該筆有 raw 與 inputTitle，也可還原到輸入草稿。

資料表欄位：
- code text primary key：五位數分享碼，加上 ^[0-9]{5}$ 檢查
- title text：顯示標題
- html text：已過濾的文章 HTML（讀取時再次過濾）
- raw text：原始 Markdown／文字／HTML；DOCX／PDF 可為空
- input_title text：輸入頁的原始標題
- format text：markdown、html、docx、pdf 等
- format_label text：顯示用的格式名稱
- created_at timestamptz：建立時間
- expires_at timestamptz：選填到期時間；過期後不可讀取

建表與 RLS 範例：

create table if not exists public.shared_articles (
  code text primary key check (code ~ '^[0-9]{5}$'),
  title text not null,
  html text not null,
  raw text,
  input_title text,
  format text not null default 'markdown',
  format_label text,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

alter table public.shared_articles enable row level security;

create policy "shared_articles_public_read"
on public.shared_articles for select
using (expires_at is null or expires_at > now());

create policy "shared_articles_public_insert"
on public.shared_articles for insert
with check (
  code ~ '^[0-9]{5}$'
  and char_length(title) between 1 and 200
  and char_length(html) between 1 and 200000
  and char_length(coalesce(raw, '')) <= 200000
  and (expires_at is null or expires_at > now())
);

注意：以上只開放新增與讀取，沒有開放更新與刪除。過期資料的清理建議日後用 Supabase 排程或 Edge Function 以 service role 執行。

前端改動範圍（預計）：
- pages/render.html：新增分享碼輸入欄、分享按鈕與分享碼顯示區。
- assets/js/reader.js：產生／檢查五位數、寫入與讀取 API、處理 ?code=、錯誤訊息。
- assets/css/reader.css：分享碼欄位與顯示區樣式。
- skills/render/SKILL.md：補上共享流程、API 設定與限制。
- 新設定檔（可選）：放 Supabase URL 與 anon public key；也可先用 placeholder，待專案建立後填寫。

五位數與安全限制：
- 五位數只有 100,000 組；以 code 作為主鍵，碰撞時重試。若同時存在大量分享，重試次數會增加，建議加 expires_at 定期清除。
- 五位數很容易被枚舉；任何拿到代碼的人都能讀取，不可存放敏感或私人內容。
- anon public key 會出現在前端是正常的，但必須搭配嚴格的 RLS；否則任何人都能濫寫或讀取其他資料。
- 公開新增 API 可能被濫用（塞滿代碼、濫發內容）；正式環境需考慮速率限制、驗證碼或 Edge Function。
- 儲存前與顯示前都要經過 DOMPurify；限制 HTML／raw 長度（範例為 200,000 字元）。
- 若只是「看同一篇文章」，不需要即時同步；若要同步捲動位置、閱讀進度或共同編輯，需另外設計 Realtime／WebSocket 與更新權限。

============================================================
5. 待確認事項
============================================================

1. 是否接受使用 Supabase 作為外部 JSON 資料庫？
2. 若接受，請提供 Supabase Project URL 與 anon public key（或先建好專案，我再把設定接上）。
3. 分享碼是否需要有效期限（例如 30 天）？
4. 「一起閱讀」只需要看到同一篇文章，還是也要即時同步捲動／進度？
5. 分享功能是否只在閱讀畫面提供，或輸入草稿時也可分享？

目前尚未修改任何前端程式碼。待確認採用 Supabase 或改走「靜態預置分享碼（人工 commit）」後再實作。
