# SQLite Playground

更新日期：2026-12-19。

入口為 workflow.html 第四分頁 pl4，參考 Python／Go Playground 的上方編輯器與下方命令列，加入物件總管、結果表格及執行訊息。使用伺服器端 SQLite，固定操作 database/Playground.db；Company 的 SQL Server 連線不提供給這個工具。

## 操作

- 登入員工後切入 SQL 分頁，連線成功才啟用操作。
- 執行按鈕或 Ctrl／⌘ + Enter 執行選取文字；未選取時執行整個編輯區。
- 一次可提交多個以分號分隔的敘述；查詢結果各自顯示表格，NULL 與 BLOB 以文字顯示。
- 物件總管顯示資料表、索引、檢視表及觸發程序定義。資料表提供「產生查詢／新增／修改／刪除 SQL」按鈕，依實際欄位、自動編號、預設值與複合主鍵產生範本；虛擬及產生欄位不列入寫入欄位。修改與刪除範本預設條件不會符合資料，需填寫條件才會生效；按鈕只產生 SQL，不直接修改資料。檢視表提供查詢範本，執行後重新讀取結構。
- 命令列支援 .tables、.schema、.help、.exit、clear；多行 SQL 以分號送出，Esc 清除未完成內容，上下鍵選擇歷史。
- 「載入 CRUD 範例」只改編輯器，包含建表、新增、查詢、修改與刪除資料列；「清除輸出」只清畫面，不會刪除資料。

## 檔案與入口

- `page/workflow.html`：包含 `sql_canvas`、`sql-code`、`sql-output` 與命令列表單；執行與送出按鈕預設停用。
- `page/static/js/workflow.js`：首次切入 `pl4` 時載入 `workflow/canvas/sql.js` 的 `SQLPlayground`。
- `page/static/js/workflow/canvas/sql.js`：編輯器、物件總管、CRUD 範本、結果表格、命令列與 API 呼叫。
- `backend/src/erp/sql_playground.py`：固定 SQLite 檔案執行、原生交易與授權邊界。

## SQL 範圍與交易

提供 SQLite 原生 SELECT、JOIN、CTE、視窗函式、聚合、INSERT／UPSERT／UPDATE／DELETE／RETURNING，以及資料表、索引、檢視表、觸發程序、暫存物件與虛擬資料表的建立、修改及刪除。支援 EXPLAIN／EXPLAIN QUERY PLAN、ANALYZE、REINDEX、VACUUM，以及一般 PRAGMA（例如 foreign_keys、journal_mode=WAL、integrity_check、table_xinfo）。虛擬資料表、FTS5、JSON 等功能依部署的 SQLite 版本與編譯模組提供，可查詢 sqlite_version() 與 PRAGMA compile_options。

使用 SQLite 語法，不是 SQL Server／T-SQL；以 LIMIT 取代 TOP，整數自增主鍵可使用 INTEGER PRIMARY KEY。不自行模擬 SQLite 未提供的 SQL 語法、預存程序或 sqlite3 CLI 的全部點命令。

採 SQLite 原生交易：未使用 BEGIN 時，各敘述依 SQLite 規則自動提交；後續敘述失敗不會回復先前已提交的內容。需要整批成功或失敗，請在同一次請求中送出 BEGIN、SQL 與 COMMIT。支援 ROLLBACK、SAVEPOINT、ROLLBACK TO、RELEASE，以及同批次多筆交易。未結束的交易會回復並回報錯誤，不跨 HTTP 請求保留交易。VACUUM 必須在交易外執行。連線層級 PRAGMA 與 TEMP 物件只在該次請求有效；foreign_keys 每次連線預設開啟，持久化 PRAGMA 則依 SQLite 原生規則保存。

資料庫檔案固定，介面與 API 不提供刪除資料庫功能；SQLite 本身也沒有 DROP DATABASE 語法。允許 DROP TABLE／VIEW／TRIGGER／INDEX 與 DELETE 資料列。仍不開放任意伺服器檔案操作：ATTACH／DETACH、VACUUM INTO、load_extension、readfile／writefile 均禁止；VACUUM 所需的內部暫存資料庫由授權器單獨放行。

保留伺服器保護：禁止 writable_schema、temp_store_directory、data_store_directory；禁止設定 max_page_count、hard_heap_limit、soft_heap_limit、threads，busy_timeout 只能設定 0～1,000 毫秒，journal_mode 不可設為 OFF。其他 PRAGMA 交由 SQLite 原生處理；未知的 PRAGMA 可能被 SQLite 忽略。這些限制避免跨出共用遊樂場檔案或關閉必要保護，不再以僅允許資料表／索引 DDL 的方式限制功能。

## 資料與執行限制

所有授權員工共用同一份練習資料，資料表也會互相可見及可修改；請使用可識別自己的表名，不放入正式客戶或員工資料。不建立示範資料，範例須由使用者自行執行。

每批次最多 64,000 字元、100 個敘述；Python 程序鎖最多等待 5 秒，SQLite 進度回呼以自請求開始計算的 5 秒判斷中斷，並非所有 SQLite 操作都能精確在 5 秒結束。每組最多顯示 500 列、單一儲存格文字最多 2,000 字元、總結果最多 1 MiB。結果超限時回復尚未提交的交易，已自動提交的內容保留；顯示列數截斷不會將 UPDATE／DELETE 限制為 500 筆，應自行使用 WHERE。SQLite 單筆內容上限 1 MiB、欄位上限 200、資料庫最多 16,384 頁（預設頁大小約 64 MiB）。

每個請求重新驗證員工與 CSRF；檔案路徑固定，不接受使用者提供的連線或路徑。Python 標準 sqlite3 負責這個獨立練習檔，業務資料仍經 Go 存取 SQL Server。

## 容器與維護

本機與容器均直接使用 database/Playground.db。Compose 將既有主機 ./database 掛載至 /app/database，資料庫及相鄰的 SQLite 交易日誌共同持久化；不另建練習資料夾、符號連結或 named volume。create_host_path=false 要求部署位置已有 database 目錄，不會自動建立空來源。SQLite 執行模組放在 backend/src/erp/sql_playground.py，避免掛載資料目錄蓋住程式；Go 查詢目錄已在編譯時內嵌。更新部署前需確認既有目錄正確且可寫入，本輪不搬移或覆寫任何資料庫。

先前的空白 sql-worker.js 已移除，本實作不需要瀏覽器 SQL Worker 或第三方 SQLite CDN。主要檔案為 page/static/js/workflow/canvas/sql.js、backend/src/erp/sql_playground.py 及 POST /api/playground/sql。

## 驗證

既有實作紀錄使用暫存 SQLite 檔驗證資料列 CRUD、檢視表、觸發程序、FTS5、PRAGMA、WAL、VACUUM、ANALYZE／REINDEX、原生交易與檔案邊界，並檢查前端 CRUD 範本與 JavaScript 語法。既有員工與 CSRF 驗證維持不變。未修改實際 Playground.db、重新啟動服務或完成真實瀏覽器操作驗收。

SQLite 語法與授權依據：[SQLite SQL 文件](https://www.sqlite.org/lang.html)、[Python sqlite3](https://docs.python.org/3.11/library/sqlite3.html)、[SQLite Authorizer](https://www.sqlite.org/c3ref/c_alter_table.html)。

## API、資料與本次核對

`POST /api/playground/sql` 本文為 `{"sql":"SELECT sqlite_version();"}`，帶入員工 Cookie 與 `X-CSRF-Token`。JSON 本文上限 300,000 bytes，SQL 內容仍受 64,000 字元限制。成功的 `data` 包含 `results`、`elapsed_ms`、`database`、`engine`、`row_limit`、`transaction_mode`；每組結果包含敘述序號、欄名、資料列、影響列數及截斷旗標。輸入或 SQLite 錯誤由 API 轉為 HTTP 400，登入與 CSRF 失敗由共用驗證處理。

文字顯示最多 2,000 字元，BLOB 只顯示前 512 bytes 的十六進位；這些是回應截斷，不改變資料值。`.exit` 只讓前端離線，按「執行」可重新連線，不刪除資料。Python／Go Playground 的 Worker、pip 與瀏覽器快取不適用本工具。

目前工作區已有未納版控的 `database/Playground.db` 及歷史 `.db`；本工具只使用 Playground.db，不會掃描或切換其他檔案。`.dockerignore` 目前例外允許 `database/Playground.db` 進入建置內容，來源檔存在時會被 `COPY database/` 帶入映像；Compose 的 `/app/database` bind mount 會遮蔽映像同路徑。部署資料以實際掛載來源為準，不能把容器內檔案當成已自動備份。

Jenkins 使用既有部署目錄的 `database/`，建置前檢查目錄可寫與必要種子 SQL，建置後比對正規化 Compose 與既有容器掛載。仍須另外確認網站執行身分的實際寫入權限、SQLite 相鄰日誌及種子 SQL 版本。Compose 的 `/app/data` 另有重複宣告，詳見 [部署設定差異](../../backend/docs/jenkins-omv.md)。

本次文件更新未開啟或修改實際 SQLite 檔，未重跑上述既有驗證、啟動網站或操作正式環境。

## 2026-12-18 維護邊界

本次 SQLite 控制器、固定檔案、API、原生交易與限制依目前來源重新核對，沒有修改 SQLite 實作或開啟練習資料。新公告／商品與 CRM 仍使用 Company SQL Server，不能從 Playground 操作這些正式主檔。

`data/product-images`、SOP 及題圖由 `/app/data` 保存，與 `/app/database/Playground.db` 的備份分開。新的 Jenkins 掛載比對不會執行 SQLite SQL，也不會修正主機權限或自動搬移練習資料。

## 模組整理後的畫面更新

目前入口鏈為 `script.js` → `workflow.js` → `workflow/canvas/sql.js`，控制器從 `../../api.js` 取得 jsonRequest 與 requireEmployee。SQL 編輯器、狀態及輸出容器定義在 workflow.html；結果表格與物件總管仍由 createElement、textContent 等 DOM API 組合，沒有使用 Go／Python Worker，也沒有改由 TemplateView 執行 SQL。

「載入 CRUD 範例」中的 Products 是 Playground.db 裡的練習資料表，與 Company 新增的 Products 商品主檔無關。範例只有在按下執行後才會寫入 SQLite；僅搬移模組或更新文件不會建立該表。發布時需保留 workflow/canvas/ 子目錄與配對 HTML，SQLite 的持久化位置不隨前端模組變動。

## 2026-12-19 API 與資料邊界核對

POST /api/playground/sql 現由 api.py 的 _post_employee 分派，仍在呼叫前驗證員工與員工 CSRF，並以 read_json(300000) 限制本文。sql_playground.py 的 64,000 字元、500 列及 1 MiB 結果限制與固定 Playground.db 路徑維持。

新作廢流程的 OperationStates、AnnouncementStates、InquiryStates 屬 Company SQL Server；不能在這個 SQLite 工具中建立或驗收正式狀態表。SQLite 範例的 Products 也與正式商品主檔分開。本輪未開啟 Playground.db、執行 SQL 或操作正式資料。
