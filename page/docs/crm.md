# CRM 接收介面

核對日期：2026-12-19。

## 入口與權限

公開官網 `index.html` 的合作諮詢由 `index.js` 初始化 `index/contact-form.js`；`index/captcha.js` 向後端取得四位碼與 token，再使用 Canvas 繪成圖片。`crm.html` 為內部「顧客管理」，員工登入後可開啟，全體已登入員工均可查看全部諮詢，不需要額外 MIS 管理員登入。

`crm.html` 明確定義清單、表單與資料列 template；`crm.js` 的 CrmController 使用共用 RecordEditor ES6 類別，依職責分開登入、讀取、明細與事件處理。所有資料透過 textContent、template.content.cloneNode(true) 與 replaceChildren 更新，不使用 innerHTML。單號欄位固定 readonly，由首次儲存產生，既有單號不能更改。資訊部可更正既有諮詢；發表者與資訊部可作廢，作廢後內容鎖定並標記。其他員工選取後唯讀。永久刪除或封存移至 staff 的待審佇列，另需管理員登入。員工端新增、更正與作廢由伺服器重新檢查權限並驗證員工 CSRF；永久處置則驗證管理員工作階段與管理員 CSRF。`crm.css` 引用共用框架與雙區樣式，窄螢幕改為上下排列。

## 諮詢送出與重試

表單包含姓名、公司、稱謂、電話、郵件、選填的 LINE／WeChat、聯繫時段、區域、問題類別、需求內容及資料使用同意。電話、郵件、聯繫時段、區域、類別與內容均為後端必填驗證；其他聯繫方式須同時填平台與帳號，也可全部留白。

request_id 由前端以 `crypto.getRandomValues` 產生 UUID4，受理編號由後端另外產生 UUID4。驗證碼欄位使用 `token` 與字串 `answer`，保留數字前導零。點選圖片或更新按鈕可重新取得題目。

網路或伺服器錯誤時，前端保存上一筆 payload、鎖定原表單內容，提供「確認上一筆諮詢」重試，避免不確定結果時重複受理；這份狀態只在目前頁面記憶體中，不是可跨重新整理還原的草稿。後端會核對 request_id 與內容，修改內容後重送相同識別碼可能回傳衝突。網站不會自動寄送確認信。

## 員工查閱與維護

| 操作 | 行為 |
| --- | --- |
| 類別篩選 | 訂單問題、帳務問題、服務協助、其他問題、無法分類 |
| 關鍵字與分頁 | 向後端查詢，每頁 30 筆；可重新整理或重試 |
| 明細 | 顯示受理編號、時間、聯絡資料、原始需求與建議聯繫部門 |
| 新增 | 全體已登入員工可新增，需確認客戶資料使用同意；不需官網驗證碼 |
| 更正／作廢 | 資訊部可更正；發表者與資訊部可作廢；單號不可修改 |
| 永久刪除／封存 | 管理員至 staff 待審佇列確認已作廢資料，兩者皆不可逆 |
| 電話／郵件 | `tel:`、`mailto:` 開啟使用者工具，網站不自動聯繫或記錄處理歷程 |

前端以請求版本忽略過期的清單／明細回應，文字使用 `textContent` 呈現，不先轉成 HTML 跳脫字串。修改只更正聯絡資料與需求，不新增指派、聯繫進度、回覆或追蹤流程。建議部門只是線下分工提示，不限制已登入員工讀取聯絡資料。

## 檔案與驗證界線

入口由 `script.js` 的 `crm` 控制器映射載入；官網表單則由 `index.js` 使用。後端 API、驗證碼期限、防重交易與資料表見 [CRM 後端文件](../../backend/docs/crm.md)。

既有實作紀錄曾以本機預覽資料檢查清單、明細、手機版及替身 API 權限。2026-12-18 的既有實作另以本機假 API 檢查作者作廢按鈕與唯讀明細，未送出正式諮詢或驗收 SQL Server 並行行為。

## 共用編輯器與公開表單差異

`crm/record-editor.js` 只操作 `crm.html` 預先定義的清單、欄位與列 template，將既有編號保存在控制器並固定 readonly；篩選、頁碼與明細讀取各有狀態訊息。CRM 使用後端每頁 30 筆分頁，營運／公告／商品清單則由各控制器與共用編輯器處理篩選，不應假定所有資源都有同一分頁 API。

員工新增呼叫 POST /api/crm/inquiry，資訊部更正沿用同一路徑帶 sheet_no，作廢改用 POST /api/records/void（resource=inquiries、record_no=單號），舊刪除路由回傳 403；最終處置在 staff，使用管理員工作階段。先前的公開表單重試說明只適用 ContactForm；內部 RecordEditor 保留新增請求識別碼，但不能把重新整理頁面當成持久化草稿。

版面共用 `page/static/css/crm/record-editor.css`，由 crm.css 與 sales.css 分別引用。部門權限由後端強制檢查；前端唯讀／隱藏按鈕只協助操作。

## 現行檔案配對

| 功能 | JavaScript | 配對結構 |
| --- | --- | --- |
| 官網提交與驗證碼 | `page/static/js/index/contact-form.js`、`index/captcha.js` | `page/index.html` 的合作表單及 Canvas |
| 內部清單與明細 | `page/static/js/crm.js`、`crm/record-editor.js` | `page/crm.html` 的 data-record-* 元素與列範本 |
| 營運共用編輯器 | `page/static/js/sales.js` 匯入同一個 `crm/record-editor.js` | `page/sales.html` 各維護區塊 |

RecordEditor 直接查找及複製 HTML 中的列範本，沒有透過 TemplateView 解析 slot；不要將其他頁面的範本命名規則直接套用到這個編輯器。上述檔案須依完整相對路徑部署，不能恢復已移除的 static/js/contact-form.js 或 static/js/captcha.js 舊位置。

## 作廢後的顯示與處置

CRM 清單與明細保留已作廢紀錄，顯示作者及狀態，表單不可再更正；永久封存後，清單與明細 API 都排除該筆資料。內部新增作者取自登入員工，公開表單及無作者的歷史資料不回填員工，僅資訊部可作廢。

管理員改至 `page/staff.html` 的待審佇列，控制器為 `page/static/js/staff/review-queue.js`；確認後呼叫 POST /api/admin/records/finalize，需 resource=inquiries、record_no、action=delete/archive、confirmed=true。封存保留資料但不能還原或再刪除，永久刪除則移除狀態與諮詢主檔；兩者僅接受已作廢且未封存資料。本輪只核對來源與文件，未實際送出處置請求。
