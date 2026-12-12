# SQL Playground 現況

核對日期：2026-12-12。工作面板第四分頁 `pl4` 已放置 SQL 編輯區與命令列介面，目前尚未完成執行功能。

## 檔案與入口

- `page/workflow.html`：包含 `sql_canvas`、`sql-code`、`sql-output` 與命令列表單；執行與送出按鈕預設停用。
- `page/static/js/workflow.js`：首次切入 `pl4` 時載入 `canvas/sql.js` 的 `SQLPlayground`。
- `page/static/js/canvas/sql.js`：目前只有初始化旗標與元素查找，沒有綁定執行、重設、清除或命令列事件；部分查找 ID 也尚未與 HTML 對齊。
- `page/static/js/canvas/sql-worker.js`：目前為空檔，沒有 SQLite 引擎載入或 Worker 訊息處理。

## 功能界線

目前無法執行 SQL、使用 `.tables`／`.schema`／`.exit`、重設資料庫或保存資料。介面中的快捷鍵、SQLite 指令與「資料保留在伺服器根目錄」是尚未實作的說明，不能當成現行操作方式。

此分頁尚未連接網站的 SQL Server，也沒有資料庫檔案上傳、下載或伺服器儲存流程。頁面頂部顯示 SQL Playground 名稱，只表示模組初始化完成，不表示 SQL 執行環境已就緒。

本次只核對並補充文件，未實作 SQL 引擎或調整介面。後續若要完成此工具，需要另行確認執行環境、資料保存位置與存取範圍，再同步介面、Worker 與操作說明。
