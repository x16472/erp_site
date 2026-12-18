# CRM 諮詢接收

更新日期：2026-12-19。CRM 提供諮詢建檔、查閱與資訊部更正與發表者／資訊部作廢，聯繫由人員使用客戶電話或郵件另行處理。

## 範圍與權限

全部已登入員工可新增與查看所有諮詢；更正限資訊部；作廢限發表者及資訊部，管理員確認後才能永久刪除或封存，使用員工主檔即時驗證與員工 CSRF。未登入訪客只能提交公開表單。畫面保留問題分類、關鍵字搜尋、分頁、原始需求及聯絡方式，不提供指派、聯繫進度更新、回覆、下次追蹤或處理歷程。

原部門表改作線下聯繫分工提示：訂單問題為營運部／資訊部、帳務問題為財務部／資訊部、服務協助及其他問題為全體、無法分類為資訊部。此資訊不限制已登入員工讀取聯絡資料。

電話與 mailto 連結只開啟使用者的聯絡工具，不會由網站自動撥號、寄信或記錄聯繫歷程。

## 送出與交易

```mermaid
flowchart LR
    A[訪客填寫並取得驗證碼] --> B[前端產生 UUID4 request_id]
    B --> C[後端驗證欄位與 token]
    C --> D[開始交易並鎖定 RequestId]
    D --> E{相同請求已存在？}
    E -->|內容相同| F[回傳原受理編號]
    E -->|不同內容| G[409 拒絕]
    E -->|不存在| H[產生獨立 UUID4 受理編號]
    H --> I[寫入並提交]
    I --> J[CRM 分類查閱及線下聯繫]
```

- request_id 為前端以 crypto.getRandomValues 產生的 RFC 4122 UUID4，設定正確的版本與 variant 位元；支援內網 HTTP，不依賴只在安全環境提供的 randomUUID。
- SheetNo 為後端獨立產生的 UUID4，不再由 request_id、姓名、時間或固定 namespace 推導。
- RequestId 與 SheetNo 各有 SQL UNIQUE 限制；UUID4 提供隨機性，唯一限制防止實際重複。遇唯一衝突，回復該次交易後重新查詢原 request_id／重取 UUID4，最多三次。
- 相同送出的重試保留 request_id 及原內容，透過 UPDLOCK／HOLDLOCK、唯一索引與內容雜湊處理；同識別碼不同內容回傳 409。內容雜湊用於一致性比對，不是識別碼。
- 接收主檔與 InquiryStates 的作者關聯在同一交易寫入；不再寫入 CustomerInquiryActivities。提交結果不明時不宣稱失敗回復，使用原 request_id 重試確認。

## 驗證碼契約

後端產生四位數字字串及短效 token，前端 Canvas 繪圖。欄位統一為 GET data.token → ImageCaptcha.token → POST token → 後端 payload.get("token")；answer 保持字串，保留例如 0042 的前導零。正確答案、有效期限與來源由後端確認。

驗證碼十分鐘有效，取得後至少兩秒才可送出；每個直接來源十分鐘取碼上限 120 次、提交上限 30 次。這是基本濫用防護；經代理可能共用來源 IP。驗證碼 Token 保留既有密碼學隨機來源，不與業務 UUID 混用。

## API 與檔案

| API | 用途 |
|---|---|
| GET /api/contact/challenge | 公開取得四位驗證碼與 token |
| POST /api/contact/submit | 驗證、交易寫入並回傳受理編號 |
| GET /api/crm/options | 問題分類與線下聯繫分工 |
| GET /api/crm/inquiries?page=1&search=&topic= | 全員可讀的接收清單，每頁 30 筆 |
| GET /api/crm/inquiry?sheet_no=... | 原始需求與聯絡資料 |

原 POST /api/crm/update 不恢復。新增 POST /api/crm/inquiry，sheet_no 空白代表員工新增，非空白代表資訊部更正；POST /api/records/void 以 resource=inquiries、record_no=單號申請作廢，限發表者或資訊部並檢查員工 CSRF。永久處置移至 staff 待審佇列，另需管理員登入及管理員 CSRF。內部新增使用共用欄位及資料同意驗證，不需公開驗證碼；前端為新表單保留 UUID4 request_id，失敗重試沿用該值以防重。更正不改單號、建立時間或原 RequestHash。

業務位於 backend/src/erp/crm.py，驗證碼位於 contact.py，輸入驗證位於 input.py；Go 查詢集中 database/queries.json 的 crm.request.lock、crm.insert、crm.list、crm.detail。前端由 crm.js 驗證員工並更新歡迎文字，共用 crm/record-editor.js 實作清單、分頁、明細與 CRUD；列表與操作各有獨立狀態訊息。

## 資料庫與相容性

沿用既有 Company，不修改 .env。CustomerInquiryTables.sql 提供 CRM 接收主檔；CreateTables.sql 同時包含 CRM、既有業務、公告／商品與作廢／封存狀態表結構；啟動不自動建表或搬移資料。

Company 先前已建立的追蹤欄位及 CustomerInquiryActivities 留在原處，程式不再讀寫；本次不 DROP 舊追蹤表；但管理員只在作廢後以最終處置 API 永久刪除所選接收主檔，不應再描述成全部歷史皆不可刪除。接收 INSERT 僅指定聯絡及防重欄位，可相容既有有預設值的欄位。現存舊格式 SheetNo／RequestId 不重編；新送出改用 UUID4，新 request_id 須為 UUID4。

更新查詢後須重新編譯 Go，並同步部署 Python 與前端。舊頁面產生的 REQ_ 識別碼不符合新契約，部署後須重新整理表單。

## 驗證界線

既有實作紀錄曾使用記憶體替身檢查 UUID4 版本、隨機獨立性、重送取回、內容衝突及唯一衝突後重試，未建立真實測試客戶。實際瀏覽器及 SQL Server 並行行為仍需部署驗收。

## 請求、回應與發布核對

公開提交本文接受 `request_id`、`contact_name`、`company`、`salutation`、`phone`、`email`、`social_platform`、`social_account`、`contact_period`、`region`、`topic`、`message`、`consent`、防機器人欄位 `website`，另帶驗證碼 `token`、字串 `answer`。`consent` 必須為 true，`website` 必須空白；LINE／WeChat 平台與帳號須同時提供或同時留白。欄位清單與選項由 input.py 驗證，不接受前端指定負責人或狀態。

`GET /api/contact/challenge` 的 `data` 包含 token、code、相容的 question 與 expires_in，四位碼會交給瀏覽器繪圖；這是目前的基本驗證流程，不是只在伺服器保存答案的圖像服務。提交成功回傳 HTTP 201，`data` 為 `sheet_no` 與 `status: 已受理`；內容衝突回傳 409，限流回傳 429 並帶 Retry-After: 600，資料庫結果未確認則回傳 503。重試需保留原 request_id 與內容。

CRM 三個 GET API 都先驗證員工，無 MIS 管理員或部門限定；列表回傳 items、page、page_size、total。時間由 SQL Server 的 UTC CreateTime 輸出，前端轉為使用者本機時間。公開提交另外拒絕 Sec-Fetch-Site 為 cross-site 的請求；它不使用員工登入或員工 CSRF，不能將此流程與員工寫入 API 混為一談。

目前資料庫目錄有獨立 CustomerInquiryTables.sql，CreateTables.sql 也包含接收主檔；兩份結構須同步維護，既有庫不由一般啟動補建 CRM 表。新版部署前由維運核對結構，不能把 2026-12-16 的實作紀錄當成目前 Company 結構已驗收。

既有實作紀錄曾使用替身驗證資訊部權限、CSRF、SQL 參數與交易呼叫，並以本機模擬資料檢查清單／明細／手機版；未新增正式諮詢、讀取正式客戶資料或執行正式 SQL。介面說明見 [CRM 接收介面](../../page/docs/crm.md)。

## 目前內部維護契約

| API | 本文與權限 |
| --- | --- |
| POST /api/crm/inquiry | sheet_no 空白為新增，已登入員工均可操作；非空白為更正，僅資訊部 |
| POST /api/records/void | resource=inquiries、record_no=單號；發表者或資訊部 |
| POST /api/admin/records/finalize | 管理員確認已作廢資料，以 action=delete/archive、confirmed=true 永久處置 |

內部操作回傳 data；新增沿用 UUID4／RequestHash 的 submit 防重邏輯，更正只寫允許的聯絡與需求欄位，不重編單號或更新原防重雜湊。員工端新增、更正與作廢使用員工 CSRF，管理員最終處置使用管理員 CSRF；內部建檔仍需資料使用同意，但不需官網驗證碼。資料不再符合條件、權限不足或交易失敗時不應自動改成另一張新單。

前端改用 CrmController 與共用 RecordEditor、HTML template；公開表單仍由 ContactForm／ImageCaptcha 處理。新介面與營運共用機制見 [營運維護](sales-catalog.md)，舊紀錄中的只讀介面描述不代表目前全部功能。

2026-12-18 的既有實作以替身檢查權限、作廢及封存鎖定，並用假 API 檢查瀏覽器明細與按鈕；未新增、更正或刪除正式客戶資料。

## 前端模組配對

公開表單的完整位置是 `page/static/js/index/contact-form.js` 與 `page/static/js/index/captcha.js`；內部入口是 `page/static/js/crm.js`，共用編輯器為 `page/static/js/crm/record-editor.js`。後者由 CRM 與營運頁共同匯入，操作各頁 HTML 的靜態列範本；公開驗證碼與員工 CSRF 契約保留；作廢及管理員最終處置另見營運維護文件。發布時應同步配對 HTML 與整個 js 子目錄，避免只有公開表單或內部維護其中一側載入失敗。

## InquiryStates 與現行部署相依

目前 submit 在接收主檔新增後，於同一交易執行 lifecycle.inquiries.link，將 CustomerInquiries.Id 與 InquiryStates.CustomerInquiryId 關聯。內部建檔保存登入員工的 CreatedByNo，公開提交保存 NULL；舊資料不推定作者。CustomerInquiryTables.sql 只提供接收主檔，單獨套用它不足以支援目前流程；既有庫另需審閱 CreateTables.sql 中的 InquiryStates 及其外鍵區段。

crm.list、crm.detail 排除已封存資料，仍回傳已作廢資料及 created_by、created_by_name、is_void、is_archived、voided_by、voided_at。更正先經 lifecycle.require_active 鎖定同一狀態，作廢與封存後禁止更正。舊 POST /api/crm/inquiry/delete 在員工與 CSRF 驗證後回傳 403，不再執行刪除。

狀態及最終處置實作集中 backend/src/erp/lifecycle.py；管理員處置需與員工綁定的工作階段及管理員 CSRF。2026-12-19 本輪只核對原始碼、SQL 定義及文件，未連線確認 Company 實際表結構或執行作廢／封存。
