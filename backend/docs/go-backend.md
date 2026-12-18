# Go 後端與 Python gRPC

核對日期：2026-12-19。

`backend/cmd/erp/main.go` 是唯一服務入口，`page/tools/go-playground/playground_js_wasm.go` 僅供瀏覽器 WASM 工具。舊 backend/app.py 的 HTTP 服務由 Go 取代；API 業務轉移至 backend/src/erp/api.py、domain.py，其他文件／影音／輸入模組一併搬到 backend/src/erp。backend/data.py 的 SQL 驅動與 DDL 已由 database/data.go 與 database 腳本取代。

Go 提供頁面白名單、靜態檔案邊界檢查、HTTP 限流、請求大小與期限；API 的方法、路徑、標頭與本文透過 protobuf 傳給 Python。重複 Set-Cookie 逐筆保留，目前 Secure 旗標只依 Go 收到的請求是否具有 TLS（`r.TLS != nil`）設定；反向代理以 HTTP 轉送時不會自動加入 Secure。GET、POST、DELETE 沿用既有契約，工作階段與 CSRF 驗證仍由 Python 業務層執行。

`api.Handler.do_POST` 使用 Python 3.11 `match-case` 區分公開、登入登出、員工寫入與管理員寫入。員工及管理員路由分別集中驗證後傳入 `_post_employee`、`_post_admin`，兩者同置於 api.py，例外統一由 POST 入口轉為原有 HTTP 回應。相同的法遵／實務作答及舊員工刪除路徑使用 OR pattern 合併。DELETE 路由、管理員帳密結果及員工登入模式也使用 `match-case`；輸入及權限的單一條件仍以提前回傳限制。各分支使用當地建立的變數或明確傳入的工作階段，不依賴其他路由的賦值。

HTTP 預設只監聽 `127.0.0.1`。直接提供 HTTPS 時設定 `--host`、`--port`、`--tls-cert` 與 `--tls-key`；憑證與私鑰也可透過 `ERP_TLS_CERT`、`ERP_TLS_KEY` 指定，最低支援 TLS 1.2。由 Cloudflare Tunnel 等反向代理提供 HTTPS 時，使用 `--tls-proxy` 或 `ERP_TLS_PROXY=1` 明確允許非回送位址的 HTTP 監聽，並以容器網路或防火牆隔離後端埠；程式不依據用戶端傳入的轉送標頭判定信任。HTTP 監聽衝突與 TLS 憑證錯誤會在資料庫工作前回報。

一般 API 的 RPC 期限為 45 秒，文件同步為 10 分鐘；RPC 完成後，回應傳送期限重新設為 15 秒，避免慢速用戶端長期占住並行名額。靜態檔案也使用 15 秒傳送期限。

每次 HTTP 或背景工作建立 Go request scope；Python 的資料庫 client 僅傳送查詢代碼、獨立參數與受限動態選項。Go 使用固定查詢目錄及參數綁定，管理 SQL Server 連線池、唯讀／寫入資格、交易所有權與請求取消。交易直到業務 commit 才提交，未提交交易在連線關閉或 scope 結束時回復；不自動重試寫入。

兩個 gRPC 服務綁定 IPv4 回送位址，不公開容器連接埠。每次啟動使用隨機權杖驗證，資料庫操作還需符合 Go 發出的 request scope。日期、小數、位元組與大整數採明確 JSON 型別標記，不用浮點數承載奈秒時間戳。Go 私有端點提供管理員驗證資料給可信任的 Python 程序，HTTP 回應不含帳密或 SQL 錯誤細節。

Go 停止時先停止背景 SOP 同步與長時間同步請求，取消其資料庫範圍並回復未提交交易；已提交的變更仍會保留。一般 API 等待完成，HTTP 清理期限為 90 秒；之後通知 Python 停止，逾時則回收子程序。systemd 與 Compose 的停止期限為 110 秒，涵蓋 HTTP 與子程序清理。Python 監測父程序 stdin EOF 防止孤兒程序。Python 意外停止會讓 Go 結束，由 systemd／Compose 重新啟動。單一服務目前仍只使用一個 Python 工作程序；不支援共享記憶體工作階段的多副本部署。

`start.bat` 預設監聽 `0.0.0.0:80`，`start.sh` 預設監聽 `0.0.0.0:8080`，兩者都傳入 `--allow-lan-http`。目前 HTTP 層的私有／回送來源檢查已註解停用，命令列的監聽位址限制仍保留；此旗標不能取代防火牆或代理網路隔離。以上依 2026-12-18 原始碼核對，未在本次修改 HTTP 或 Cookie 行為。

## 資料庫相容性

啟動時辨識 dbo.Employees 實體表與 dbo.Company_Staff 檢視表，選擇新／舊查詢目錄。新結構透過 17 個單表檢視表保留原業務欄位名稱，實體命名與型別依 [資料庫規範](../../agents/DATABASE.md)。正式 SQL Server 業務資料的 Python 層不執行 DDL、不接受任意 SQL。獨立的 [SQLite 遊樂場](../../page/docs/sql-playground.md) 透過 POST /api/playground/sql，在固定 database/Playground.db 接受 SQLite SQL，支援資料列 CRUD、資料表、檢視表、觸發程序、虛擬資料表、PRAGMA、VACUUM 與原生交易；不提供資料庫刪除或任意檔案存取。每次更改內嵌查詢 JSON 後必須重新編譯 Go。切換資料庫結構後必須重啟服務。

`--init-db` 只用於全新資料庫，順序為建立結構、辨識結構、匯入初始員工，再執行 Python 業務初始化，確保依員工計算的部門狀態正確。`--sync-docs` 執行 SOP 同步後退出；`--skip-doc-sync` 預設為 false，一般啟動會先提供 HTTP 服務，再於背景同步文件。背景同步失敗不關閉網站，記錄階段、gRPC 狀態碼、錯誤類別與耗時，不記錄原始錯誤訊息。員工由 Go 執行 database/SeedEmployees.sql 一次性初始化，不再讀取 CSV，之後由員工管理維護；同一初始化交易以 SeedOperationCategories.sql 補齊日報必要類別，不覆寫既有值。`--check` 不連資料庫，環境檢查期限為 30 秒。

`--check`、`--init-db`、`--sync-docs` 互斥；`--sync-docs` 也不可搭配生效中的略過同步設定。若環境已有 `ERP_SKIP_DOC_SYNC=1`，可使用 `--sync-docs --skip-doc-sync=false` 明確覆寫。維護命令不依賴 HTTP 監聽及 TLS 設定。

## 驗證

依 Phoenix 指示移除自動測試程式與模擬資料庫相依套件。正式資料庫行為仍由 database/data.go、查詢目錄及結構腳本負責；建置前執行 go vet ./... 與 go build ./...，發布前另確認實際頁面與 API 操作。

修改 protobuf 後使用 requirements-dev.txt 與固定版本 protoc-gen-go／protoc-gen-go-grpc 執行 backend/tools/generate_rpc.py；產生檔不手動修改。實作參考 [gRPC Go 官方文件](https://grpc.io/docs/languages/go/basics/) 與 [Microsoft SQL Server Go 驅動](https://github.com/microsoft/go-mssqldb)。


## 模擬考與營運日報

模擬考建立時透過 Go 資料庫層取得 SQL Server UTC 快照，明確寫入開始與到期時間；讀取題組及儲存答案也以 SQL Server UTC 判斷期限。API 回傳帶時區的 expires_at 與 server_time，前端以單調時鐘倒數並每 60 秒重新校時，不以瀏覽器本機日期直接判斷到期。已交卷的題組仍依原規則提供檢討，未交卷不揭露答案。

GET /api/operations/categories 提供員工可填報的資料庫類別，與既有員工驗證一致。日報選項與授權據點清單分開載入，提交成功後即使紀錄刷新失敗，也保留成功訊息；使用者可重新整理，避免重複送出。

## SOP 查閱與題庫編號

`exam.html` 的 SOP 文件分頁使用員工驗證保護的 `GET /api/manuals` 目錄與 `GET /api/manuals/document?id=...` 章節 API，只回傳啟用文件。前端提供分類、搜尋、章節定位與重新讀取，不會因為開啟查閱頁而同步來源或寫入資料庫。章節文字以純文字呈現，文件中的 HTML 不會當作程式執行。

題庫的實體 Id 與 QuestionNo 分開分配。相容檢視表及 API 的題目 id 仍代表 QuestionNo，三張作答相關資料表及快照沿用該值；新增題目必須回傳 QuestionNo。MIS 題庫資料表查閱會排除內部編號欄位，CRUD API 仍保留操作所需的識別值。詳細關聯及部署方式見 [題庫維護](question-bank.md)。

前端 HTML 僅載入 `static/js/script.js`，共用 API 在 `api.js`，各頁由入口選擇控制器初始化。Canvas 遊戲在 `static/js/game/canvas/`，工作面板與 module Worker 在 `static/js/workflow/canvas/`；Go WASM 資源仍在 `static/golang-runtime/`。部署請同步完整目錄，不能只更新 HTML 或只複製原先位置的 Worker。


## 官網諮詢與 CRM

CRM 支援公開接收、員工建檔／查閱及資訊部更正及發表者／資訊部作廢，後續由電話／郵件聯繫。後端驗證公開表單與四位驗證碼 token，以交易鎖、RequestId 唯一限制及內容雜湊防重；請求與受理編號使用獨立 UUID4。不提供指派、處理狀態、回覆或聯繫歷程。內部更正不改 SheetNo、建立時間及原 RequestHash，管理員在作廢後確認永久刪除才移除接收主檔；不是恢復舊的 /api/crm/update 追蹤流程。詳見 [CRM 接收文件](crm.md)。

## SOP 上傳與 SQLite 例外

`GET /api/admin/manuals/upload-settings` 提供上傳目錄、格式與大小；`POST /api/admin/manuals/upload` 驗證員工、管理員及 CSRF，接受 `file_name`、`content_base64`，只保存來源檔至 `data/raw/sop/`。單檔上限 4 MiB，Go HTTP 本文上限 7 MiB；管理員另行同步才解析及建立草稿，詳見 [SOP 上傳](sop-upload.md)。

`POST /api/playground/sql` 通過員工與 CSRF 後，由 `sql_playground.py` 使用 Python 標準 `sqlite3` 存取固定 `database/Playground.db`，不使用 Company 的 SQL Server 連線或 Go 查詢白名單。每次請求新建連線，未提交交易會回復，先前自動提交的敘述仍保留。所有員工共用練習資料，限制與回應契約見 [SQLite Playground](../../page/docs/sql-playground.md)。

`--check` 只驗證 Python 版本與既有相依模組匯入，不開啟 Playground.db、不驗證 SQLite 可寫性、Company 結構、SOP 來源或瀏覽器功能。部署須另核對 `database/`、`data/` 與照片目錄；Go 編譯內嵌查詢，但 SeedEmployees.sql、SeedOperationCategories.sql 仍在啟動時由檔案讀取，不能將整個 database/ 只留下 SQLite 檔。

本次只核對文件及靜態配置，未建置程式、啟動服務或驗收資料庫。

## 營運、公告與商品的員工權限

目前員工維護使用 `/api/operations/records`、`/api/operations/record`、`/api/catalog`、`/api/catalog/save`、`/api/crm/inquiry` 與 `/api/records/void`。員工寫入驗證員工及員工 CSRF；日報／諮詢更正限資訊部，作廢限發表者與資訊部。公告既有內容由 MIS 管理員編輯；商品／分類員工寫入限營運部、資訊部，管理員另有完整 CRUD。舊員工刪除路由均回傳 403。

日報依目前部門的據點授權查詢，但可讀全部 CRM 與公告／分類／商品維護清單。日報更正保留提交者及活動，回到待審核；日報與諮詢／公告作廢後，交由 staff 待審佇列的管理員永久刪除或封存。管理員日報刪除一併刪除活動，封存後不可恢復或再修改。

公開 `/api/catalog/public` 僅提供已發布公告、啟用分類及已發布商品，`/api/catalog/image?name=...` 對未登入讀者檢查圖片是否正被公開商品引用。商品圖實際由 catalog.py 寫入 `data/product-images/`；Compose 額外的 `/app/page/static/product-images` volume 不會自動接收這些檔案。

資料表定義與價格、外鍵、圖檔及重試限制見 [營運／公告／商品維護](sales-catalog.md)。目前只將新表定義加入 CreateTables.sql，一般啟動不會建立或升級既有庫；需重新編譯 Go 才會更新內嵌查詢。

## 靜態前端與後端的更新分界

目前前端依頁面分為 `page/static/js/index/`、`exam/`、`mis/`、`crm/`、`workflow/` 與 `game/`；共用範本工具在 `api/template-view.js`，HTTP／CSRF 工具仍在 api.js。部分介面從 HTML template 複製，另有直接使用 DOM API 的動態表格與型別表單；後端仍只提供資料與靜態資源，不負責在 API 回應中產生這些 HTML。

只調整靜態頁面與 JavaScript 時，本機／systemd 可同步配對的 page/ 檔案後重新載入瀏覽器，不需因此重新編譯 Go；容器的 page/ 由 Dockerfile 複製進映像，須建置並更新網站容器。若同時改動 Go 或內嵌查詢，仍依前述方式重新編譯。前端重構沒有新增 Python HTTP 入口，也沒有改變私有 gRPC 邊界。

## 作廢服務與管理端分派

`backend/src/erp/lifecycle.py` 集中據點授權、狀態鎖定、作廢、永久刪除／封存及待審清單。日報清單以部門據點篩選，並非只取作者自己的紀錄；作廢另驗證作者或資訊部。更正、回覆、審核在原交易檢查有效狀態，封存不可復原。

管理端 GET /api/admin/review-queue 提供 staff 待審資料；GET /api/admin/maintenance 供 MIS 維護，公告包含封存資料。POST /api/admin/records/finalize 接受 confirmed=true 與 delete/archive；POST /api/admin/maintenance/save、delete 提供公告／分類／商品維護。這些寫入走 _post_admin，使用與員工綁定的管理員工作階段及管理員 CSRF，不能用員工 CSRF 代替。

CreateTables.sql 目前另定義 OperationStates、AnnouncementStates、InquiryStates；查詢仍由 Go 內嵌 queries.json，Python 不執行建表。2026-12-19 文件核對沒有編譯 Go、啟動 Python、建立狀態表或驗證正式資料庫交易。

`GET /api/operations/mine` 是個人紀錄入口：先套用目前部門據點與封存篩選，再只回傳登入員工本人的日報；與 `/api/operations/records` 的據點內全部日報清單不同。
