# 營運日報、公告與商品維護

更新日期：2026-12-18。

## 介面與權限

`sales.html` 提供營運日報、公告維護、商品維護三個頁籤。HTML 清單、表單、按鈕、表頭與 template 全部直接定義於 sales.html、crm.html，沒有執行期拼接 HTML。共用 RecordEditor 類別只查找既有元素、複製列範本、以 textContent 更新資料及綁定事件。SalesController、CrmController 分別負責登入、API、選項與各頁業務；方法依職責區分。官網公告／商品由 PublicCatalogController 綁定 index.html 的靜態範本。上述模組皆為 ES6 Modules，沒有 innerHTML／outerHTML／insertAdjacentHTML；窄螢幕仍改為上下排列。

一般員工可新增資料；選取既有資料時只顯示唯讀明細。修改與刪除限目前員工主檔部門為「資訊部」者，不使用 MIS 管理員登入代替部門驗證。所有員工寫入均驗證登入與員工 CSRF Token，後端每次重新讀取員工主檔；隱藏按鈕不是權限依據。日報一般員工只讀自己的紀錄，資訊部可讀全部；CRM 已登入員工仍可查閱全部諮詢。

## 日報

- 清單提供單號／內容搜尋、日期與審閱狀態篩選，選取後顯示歷程。
- 新增沿用原有 `/api/operations/submit`，不改變提交與 MIS 審閱流程。
- 資訊部更正保留原提交者與歷程，新增 `EDITED` 活動並將狀態改回「待審核」。
- 原提交者仍可在未結案日報補充回覆；其他員工與資訊部不可冒用提交者回覆。
- 刪除日報會在同一交易內刪除該單活動與主檔，介面先顯示不可復原確認。
- 備註仍驗證個人資料限制；日期、據點與類別選項沿用既有 API。

| API | 權限與用途 |
| --- | --- |
| GET /api/operations/records | 一般員工自己的日報；資訊部全部日報 |
| POST /api/operations/record | 資訊部更正，以 id 指定單號 |
| POST /api/operations/record/delete | 資訊部刪除，以 id 指定單號 |

## 公告與商品

公告以標題、純文字內文、發布勾選及內部備註維護。商品先建立並啟用分類，再新增商品名稱、分類、說明、非負單價與選填圖片。編號由伺服器首次儲存時產生；五組表單的單號／編號欄位均明確設定 readonly 與 aria-readonly，載入及重設時不解除。序列化採控制器保存的既有鍵值，後端 UPDATE 只以編號作為 WHERE 條件，不修改編號。最多四位小數，價格小於 100000000000000。

圖片接受 JPEG、PNG、WebP，沿用員工照片的 5 MiB、Base64 與檔案特徵驗證。新圖採隨機檔名，儲存至 `data/product-images`；未選擇圖片時保留原圖。資料庫寫入失敗會移除本次新增檔案。換圖及刪除商品後的舊圖保留在資料目錄，避免破壞其他讀取中的請求；公開圖片 API 只允許已發布商品及啟用分類目前引用的圖片，員工預覽另經驗證。

分類停用會隱藏該分類所有公開商品。分類仍有任何商品時禁止刪除；須先移動或刪除商品，外鍵亦防止孤兒資料。停用分類仍可於維護清單篩選及查看，但商品儲存必須選擇啟用分類。

| API | 用途 |
| --- | --- |
| GET /api/catalog?resource=announcements/categories/products | 登入員工讀取指定主檔 |
| POST /api/catalog/save | 新增／更正；本文包含 resource、no 與明細欄位，no 空白代表新增 |
| POST /api/catalog/delete | 刪除；本文包含 resource 與 no |
| GET /api/catalog/public | 官網讀取已發布公告、啟用分類及已發布商品，不輸出內部備註 |
| GET /api/catalog/image?name=... | 讀取受限檔名的商品圖片；公開讀取另檢查發布狀態 |

官網「社群公告」新增內嵌閱讀框架，左側窄目錄、右側內文；「商品介紹」提供分類選單、圖片、說明與單價。內容透過靜態 template 與 textContent 顯示，不執行輸入的 HTML。讀取失敗提供重試；寫入成功後若清單刷新失敗，仍明確顯示已儲存。

## 資料表與部署

新增 `Announcements`、`ProductCategories`、`Products`，定義集中於 `database/CreateTables.sql` 最後的「公告與商品維護」區段。遵循 `agents/DATABASE.md`：Id INT IDENTITY 主鍵、其他欄位允許 NULL、主檔唯一 No、NVARCHAR 文字、DECIMAL(18,4) 單價、BIT IsActive，末兩欄為 Remark、CreateTime。商品以 CategoryNo 外鍵關聯分類，不以分類 Id 關聯。

既有 Company 由維運審閱後明確執行該新增區段；一般啟動不會自動建立這三張表；本次也不會對既有表執行 ALTER、重新編號或搬移資料。若先前已套用舊版建表區段，須由維運另行審閱結構差異，不能把 IF NOT EXISTS 當作既有表升級。既有實作紀錄未連線修改正式資料庫或產生正式公告／商品，本次文件核對亦未操作資料庫。固定 SQL 加入 `database/queries.json`，須重新編譯 Go，再同步更新 Python、前端；`data/product-images` 應沿用部署既有 data 持久化掛載與寫入權限。

既有驗證紀錄使用本機替身與預覽資料，不代表 SQL Server 實際執行、正式資料授權、並行交易或部署環境已完成驗收。


## DATABASE.md 與第三正規化核對

本功能採三張獨立主檔。Id 為指定的代理主鍵，每張表另有不可修改且具 UNIQUE 限制的業務編號。在應用程式已驗證編號非空的有效主檔中，業務編號也能唯一識別紀錄。依 DATABASE.md，主鍵以外欄位在 SQL 結構允許 NULL，故 UNIQUE 不取代應用程式的必填驗證；資料庫另拒絕非 NULL 的空白編號。

| 主檔 | 業務唯一編號 | 直接相依的非鍵屬性 |
| --- | --- | --- |
| Announcements | AnnouncementNo | AnnouncementTitle、AnnouncementText、IsActive、Remark、CreateTime |
| ProductCategories | CategoryNo | CategoryTitle、IsActive、Remark、CreateTime |
| Products | ProductNo | ProductTitle、ProductText、CategoryNo、UnitPrice、ImageFile、IsActive、Remark、CreateTime |

各欄位只保存一個值，沒有重複欄位組或以逗號／JSON 存放多個分類，符合 1NF。主鍵與有效業務識別碼皆為單一欄位，沒有只依賴複合鍵一部分的屬性，符合 2NF。商品不保存分類名稱或分類啟用狀態；這兩者僅由 CategoryNo 在 ProductCategories 決定，顯示時依關聯查得，避免非鍵屬性的傳遞相依，符合 3NF。商品啟用狀態是商品自身的發布設定，與分類啟用狀態是兩項獨立事實。

目前每個商品只有一張封面，ImageFile 是該商品直接相依的單一檔名，不存圖片陣列、Base64、重複目錄或可推導的 URL；實體檔案統一放 data/product-images。檔名為 32 位 UUID、句點及最多 4 位副檔名，長度最多 37，故修正為規範要求的 NVARCHAR(50)。目前沒有獨立圖片中繼資料或多圖需求，不額外引入沒有用途的資料表。

所有新表都採 Id INT IDENTITY(1,1) PRIMARY KEY，其餘欄位 NULL；文字只使用 NVARCHAR(50/250/MAX) 並預設 SPACE(0)，單價 DECIMAL(18,4) 預設 0，IsActive BIT 預設 0，最後兩欄固定 Remark NVARCHAR(250) NULL、CreateTime DATETIME2 NULL DEFAULT GETDATE()。編號採具名 UNIQUE，Products.CategoryNo 使用外鍵，明確限制 ON DELETE／ON UPDATE NO ACTION；仍有商品的分類不可刪除，單價不可為負數。

## 持久化與發布前核對

商品圖片實際位置由 catalog.py 的 IMAGE_ROOT 固定為 `data/product-images/`，透過 `/api/catalog/image` 提供。現有 Compose 新增 product_images volume 至 `/app/page/static/product-images`，這個掛載不等於程式的保存位置，也沒有同步或搬移機制。應備份實際 `/app/data` 來源內的 product-images，不能只備份額外的 product_images volume。

Jenkins 現會在建置後比對 Compose 正規化掛載與既有容器；若 data 由 bind 切成 volume、database 路徑不同，或已有圖片 volume 改名，會停止更新。首次增加配置中的 product_images 掛載可建立，但不會替它填入既有圖片。詳見 [Jenkins／OMV](jenkins-omv.md)。

一般員工新增公告／商品時也能依目前表單指定發布勾選，資訊部限制作用於既有資料更正／刪除；不要把「公開查詢只讀已發布資料」誤當成僅管理員能新增發布資料。新增公告／分類／商品 API 未提供 CRM 式 request_id 防重；回應不明時應先重新查詢確認，不能宣稱所有新增操作重試都具冪等性。

公告、分類、商品的 CreateTime 預設為 SQL Server GETDATE()，與 CRM 的 SYSUTCDATETIME() 不同；本次依結構記錄此差異，不更改時間欄位或既有資料。主檔編號由伺服器產生且 UPDATE 不改編號；SQL 的 IF NOT EXISTS 不會升級已建立的舊表。

2026-12-18 本次只核對來源、結構與文件，未執行新表 DDL、上傳商品圖、變更權限或重新驗收瀏覽器／SQL Server。

## 前端來源對照

| 功能 | 目前來源 |
| --- | --- |
| 營運日報、公告、分類及商品維護 | `page/static/js/sales.js`、`page/sales.html` |
| CRM／營運共用清單與明細 | `page/static/js/crm/record-editor.js`、`page/static/css/crm/record-editor.css` |
| 官網公告與商品讀取 | `page/static/js/index/public-catalog.js`、`page/index.html` |
| 其他頁面共用範本繫結 | `page/static/js/api/template-view.js` |

RecordEditor 與 PublicCatalogController 直接複製各自 HTML 中的 template，未使用 TemplateView 的 slot 繫結。調整共用範本工具不等於這兩個控制器會自動改變；修改列或商品卡片時，須檢查各自查找的 data 屬性與範本 ID。這些模組不需前端打包，但容器內來源由映像提供，更新仍需重新建置網站映像。
