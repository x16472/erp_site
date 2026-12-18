# SOP 來源文件上傳

更新日期：2026-12-19。

MIS「來源文件」提供上傳，先保存至專案 `data/raw/sop`，再由管理員按「同步文件與題目草稿」。上傳不立即解析，也不直接發布題目；即使後續轉檔或 SQL Server 同步失敗，已上傳的來源檔仍保留。

## 集中設定

[input.py](../src/erp/input.py) 提供：

| 設定 | 預設值 |
|---|---|
| `SOP_UPLOAD_DIRECTORY` | 專案下的 `data/raw/sop` |
| `MAX_SOP_UPLOAD_BYTES` | 4 MiB |
| `SOP_UPLOAD_EXTENSIONS` | `.doc`、`.docx`、`.xls`、`.xlsx`、`.pdf` |

目錄必須在 `data` 下的專用子目錄；前台不傳入儲存路徑。管理介面透過 `GET /api/admin/manuals/upload-settings` 取得目錄、格式及大小，`POST /api/admin/manuals/upload` 沿用員工、管理員及 CSRF 驗證。Base64 JSON 上傳仍受 Go 的 7 MiB 請求上限約束，調整檔案上限時須一併計算編碼大小。

檔名、檔案特徵及 Office ZIP 結構均由後端驗證，拒絕路徑字元、保留檔名、空檔、錯誤格式、加密 Office 與過大的解壓內容。同名或同主檔名來源不得覆寫，以免轉檔快取及資料庫來源識別混淆；修改文件時先人工確認既有來源，再採新的名稱上傳。

## 與既有同步整合

- 同時讀取既有 `data/exam` 及設定的 SOP 上傳目錄；保留既有題庫來源入口。
- 舊 DOC 沿用 LibreOffice／Windows Word COM 備援。上傳來源的轉檔結果放 `data/processed/sop`，既有來源沿用原快取。
- 缺少轉檔程式或 OCR 相依仍會依既有同步流程回報；檔案上傳成功不表示解析或資料庫匯入成功。
- 容器內仍使用 `/app/data`。目前 Compose 對該目標有 bind mount 與 named volume 重複宣告，本機正規化採用 named volume；不能假定上傳結果一定出現在主機 `./data`。先確認實際容器掛載，再備份來源、處理結果與 SQL Server，詳見 [部署差異](jenkins-omv.md)。

2026-12-16 的既有紀錄曾在暫存目錄驗證 DOCX 上傳、擷取、格式／路徑拒絕與防覆寫；未向正式文件目錄寫入測試檔，也未執行正式同步。

## API 操作與錯誤

1. 員工登入並通過 MIS 管理員登入。
2. 讀取 `GET /api/admin/manuals/upload-settings`，以目前後端設定呈現允許的副檔名、大小及目錄。
3. `POST /api/admin/manuals/upload` 送出 JSON `file_name` 與 `content_base64`，並帶入目前管理員工作階段的 CSRF Token。成功回應的 data 包含 file_name、size、directory、synced: false。
4. 再按「同步文件與題目草稿」，對應 `POST /api/admin/manuals/sync`；檢查回報、審核草稿後再發布。

後端以排他建立檔案避免覆寫，並在兩個來源目錄間核對同主檔名；上傳與同步共用程序鎖，上傳最多等待兩秒，來源正在同步時回報稍後重試。同名衝突回傳 409，格式／輸入錯誤為 400，無法寫入或同步忙碌的文件例外為 503。

瀏覽器上傳只開放 DOC、DOCX、XLS、XLSX、PDF；既有同步器還能讀取來源目錄內的 XLSM、XLTX、XLTM，不代表上傳 API 同樣允許這些格式。來源枚舉只讀兩個指定目錄的直接檔案，跳過符號連結，不遞迴搜尋任意子資料夾。

本次未上傳文件、寫入來源目錄、轉檔或同步正式資料；僅核對設定、API 與來源保存流程。題目附圖是另一條管理 API，格式與 5 MiB 上限見 [題庫與附圖](question-bank.md)。

## 2026-12-18 部署核對

上傳格式、4 MiB 限制、管理員 CSRF、先保存再同步與防覆寫流程維持目前實作。Jenkins 已比對 Compose 正規化掛載與既有來源；若實際 data 是不同的 bind／volume，會停止更新，並不自動搬移 SOP 原檔或快取。

SOP 與新增的商品圖都在容器 `/app/data` 下，但分別使用 raw/sop、processed/sop 與 product-images，不共用上傳 API 或權限。網站只更新成功及健康 API 通過，不代表 SOP 來源可寫或同步已完成。本次未上傳、解析、同步或修改來源檔。

## 管理與查閱的前端檔案

MIS 上傳設定、選檔、保存與同步事件由 `page/static/js/mis.js` 管理，配對 `page/mis.html`；冒險編輯器分支另放在 `page/static/js/mis/`，沒有接管 SOP 上傳。員工唯讀查閱則由 `page/static/js/exam.js` 初始化 `page/static/js/exam/manuals.js` 的 ManualReader，配對 `page/exam.html` 中的目錄與章節範本。

兩邊畫面共用 `page/static/js/api/template-view.js` 繫結文字與節點，API 請求仍使用 api.js。發布需包含新的 exam/ 與 api/ 子目錄及配對 HTML；範本載入成功不代表來源上傳或同步成功，也不會改變既有管理員驗證。

## 目前管理路由與功能邊界

SOP 上傳、設定及同步路徑仍由 api.py 的管理端分派處理；POST /api/admin/* 先驗證員工，再驗證同員工的管理員工作階段與管理員 CSRF。mis/catalog-maintenance.js 只接管公告／商品，staff/review-queue.js 接管日報及已作廢資料，兩者均未搬移 SOP 來源上傳或文件同步入口。

2026-12-19 重新核對的上限仍為 4 MiB，允許 DOC、DOCX、XLS、XLSX、PDF；本輪未上傳、轉檔、同步或變更來源資料。
