# SQL Playground

更新日期：2026-12-16。

入口為 workflow.html 第四分頁 pl4，參考 Python／Go Playground 的上方編輯器與下方命令列，加入物件總管、結果表格及執行訊息。使用伺服器端 SQLite，固定操作 database/Playground.db；Company 的 SQL Server 連線不提供給這個工具。

## 操作
- 登入員工後切入 SQL 分頁，連線成功才啟用操作。
- 執行按鈕或 Ctrl／⌘ + Enter 執行選取文字；未選取時執行整個編輯區。
- 一次可提交多個以分號分隔的敘述；查詢結果各自顯示表格，NULL 與 BLOB 以文字顯示。
- 物件總管顯示資料表／索引結構，可為資料表產生 SELECT 查詢；執行後重新讀取結構。
- 命令列支援 .tables、.schema、.help、.exit、clear；多行 SQL 以分號送出，Esc 清除未完成內容，上下鍵選擇歷史。
- 「載入範例」只改編輯器；「清除輸出」只清畫面，不會刪除資料。

## 檔案與入口
- `page/workflow.html`：包含 `sql_canvas`、`sql-code`、`sql-output` 與命令列表單；執行與送出按鈕預設停用。
- `page/static/js/workflow.js`：首次切入 `pl4` 時載入 `canvas/sql.js` 的 `SQLPlayground`。
- `page/static/js/canvas/sql.js`：目前只有初始化旗標與元素查找，沒有綁定執行、重設、清除或命令列事件；部分查找 ID 也尚未與 HTML 對齊。
- `page/static/js/canvas/sql.js`：SQLite 引擎載入與訊息處理。

## SQL 範圍與交易

提供 SELECT、JOIN、CTE、聚合、INSERT、UPDATE、DELETE，以及 CREATE／ALTER／DROP TABLE 和附屬索引。使用 SQLite 語法；以 LIMIT 取代 SQL Server 的 TOP，整數自增主鍵可使用 INTEGER PRIMARY KEY。沒有宣稱全面相容 SSMS 的 T-SQL、預存程序或工具功能。

每次送出採同一筆交易，任一敘述失敗則回復整批。也可把 BEGIN 與 COMMIT／ROLLBACK 放在同一批次最外層；ROLLBACK 可用於預覽結果而不保存。支援批次內的 SAVEPOINT，不跨 HTTP 請求保留未提交交易。請勿逐次送出 BEGIN 與之後的 COMMIT。

禁止附加／切換其他資料庫、刪除資料庫、VACUUM INTO、擴充載入、檔案讀寫，以及修改資料庫設定。DDL 限於資料表與索引，不開放檢視表、觸發程序或虛擬資料表；PRAGMA 只提供資料表、索引與外鍵中繼資訊。限制透過 SQLite authorizer 執行，不以 SQL 關鍵字掃描取代授權。

## 資料與執行限制

所有授權員工共用同一份練習資料，資料表也會互相可見及可修改；請使用可識別自己的表名，不放入正式客戶或員工資料。不建立示範資料，範例須由使用者自行執行。

每批次最多 64,000 字元、100 個敘述、5 秒；每組最多顯示 500 列、單一儲存格文字最多 2,000 字元、總結果最多 1 MiB。結果超限時回復交易；顯示列數截斷不會將 UPDATE／DELETE 限制為 500 筆，應自行使用 WHERE。SQLite 單筆內容上限 1 MiB、欄位上限 200、資料庫最多 16,384 頁（預設頁大小約 64 MiB）。

每個請求重新驗證員工與 CSRF；檔案路徑固定，不接受使用者提供的連線或路徑。Python 標準 sqlite3 負責這個獨立練習檔，業務資料仍經 Go 存取 SQL Server。

## 容器與維護

本機與容器均直接使用 database/Playground.db。Compose 將既有主機 ./database 掛載至 /app/database，資料庫及相鄰的 SQLite 交易日誌共同持久化；不另建練習資料夾、符號連結或 named volume。create_host_path=false 要求部署位置已有 database 目錄，不會自動建立空來源。SQLite 執行模組放在 backend/src/erp/sql_playground.py，避免掛載資料目錄蓋住程式；Go 查詢目錄已在編譯時內嵌。更新部署前需確認既有目錄正確且可寫入，本輪不搬移或覆寫任何資料庫。

先前的空白 sql-worker.js 已移除，本實作不需要瀏覽器 SQL Worker 或第三方 SQLite CDN。主要檔案為 page/static/js/canvas/sql.js、backend/src/erp/sql_playground.py 及 POST /api/playground/sql。

## 驗證

已用暫存 SQLite 檔檢查 DML／DDL、資料持久化、失敗回復、BEGIN／ROLLBACK、列數截斷及檔案邊界；Handler 呼叫確認員工與 CSRF 限制。未修改實際 Playground.db、重新啟動服務或完成真實瀏覽器操作驗收。

SQLite 語法與授權依據：[SQLite SQL 文件](https://www.sqlite.org/lang.html)、[Python sqlite3](https://docs.python.org/3.11/library/sqlite3.html)、[SQLite Authorizer](https://www.sqlite.org/c3ref/c_alter_table.html)。
