# 營運日報、公告、商品與作廢審核

更新日期：2026-12-19。

## 介面與權限

HTML 清單、表單、按鈕與 template 明確定義在對應頁面；ES6 類別依權限、資料、畫面與事件分成方法，以文字及範本節點更新內容，沒有 innerHTML、outerHTML、insertAdjacentHTML。單號與主檔編號固定 readonly，由首次儲存產生，更新不改編號。

| 功能 | 員工介面 | 管理員介面 |
| --- | --- | --- |
| 日報 | 依部門據點讀取／新增；資訊部可更正；發表者及資訊部可作廢 | staff 待審佇列審核，作廢後永久刪除或封存 |
| 公告 | 全員可新增；發表者及資訊部可作廢，不能編輯既有公告 | MIS 公告維護可新增、編輯有效公告及永久刪除作廢公告；封存由 staff 待審佇列確認 |
| 商品分類／商品 | 營運部、資訊部可新增及編輯，其他部門唯讀；員工不可刪除 | MIS 商品管理提供完整清單／明細 CRUD |
| 客戶諮詢 | 全員新增、查閱；資訊部可更正；發表者及資訊部可作廢 | staff 待審佇列處置作廢諮詢 |

日報的資訊部可使用全部據點；管理部、財務部、人事部限 MANOR 羅瓦德莊園及 SALON 可可藝術沙龍；營運部、製造部、研發部限 CRAFT 聯合工匠街及 MINE 地下堅石礦場。未列出的部門沒有日報據點授權。查詢、新增、回覆均由後端限制，前端選單同步配合。

員工寫入重新驗證員工主檔及員工 CSRF。管理作業另需綁定同一員工的管理員工作階段及管理員 CSRF，登入沿用 .env 的 BackendWebAdminUser／BackendWebAdminPassword。管理員帳密不傳到前端，也不取代員工部門驗證。

## 作廢與不可逆處置

作廢保留原內容、發表者、作廢者及時間，日報另記錄 VOIDED 活動。作廢後不能編輯、回覆或正常審核，公告不再由公開 API 回傳並排除統計；既有頁面的統計於下次輪詢更新。重送作廢不重複寫入活動。

待審佇列從 MIS 移至 staffReviewPanel，顯示一般日報及作廢公告／諮詢。作廢項目提供「永久刪除（不可逆）」與「永久封存（不可逆）」：刪除以交易移除狀態與主資料，日報一併刪除活動；封存保留資料，排除員工清單及待審佇列。MIS 可檢視封存公告，但不能再編輯、作廢、刪除或還原。

未作廢或已封存資料不能執行最終處置，沒有解除作廢／封存 API。狀態檢查及寫入在同一交易以 UPDLOCK／HOLDLOCK 鎖定，更正、審核、回覆也檢查同一狀態。替身測試不代表 SQL Server 並行驗收。

日報作者沿用原 EmployeeNo。新公告及內部諮詢記錄登入員工編號，姓名查詢 Employees，不重存姓名。舊公告／舊諮詢及官網匿名諮詢無法確認員工歸屬時標示未記錄，不回填推定作者，僅資訊部可作廢。

## API

| API | 用途 |
| --- | --- |
| GET /api/operations/records | 依部門據點取得日報與歷程，排除封存 |
| POST /api/operations/submit、record、reply | 授權據點新增、資訊部更正、作者補件回覆；更正保留作者及歷程並重新送審 |
| GET /api/catalog?resource=announcements/categories/products | 員工維護清單；公告排除封存 |
| POST /api/catalog/save | 全員新增公告；營運部／資訊部新增及編輯分類、商品 |
| POST /api/records/void | resource=operations/announcements/inquiries，record_no=原編號 |
| GET /api/admin/review-queue | 管理員日報審核及作廢處置清單 |
| POST /api/admin/records/finalize | resource、record_no、action=delete/archive、confirmed=true |
| GET /api/admin/maintenance?resource=... | MIS 維護清單；公告包含封存紀錄 |
| POST /api/admin/maintenance/save | MIS 新增及編輯有效主檔 |
| POST /api/admin/maintenance/delete | 分類／商品永久刪除；公告只接受已作廢且 confirmed=true |
| GET /api/catalog/public | 有效已發布公告、啟用分類及公開商品，不輸出內部備註 |
| GET /api/catalog/image?name=... | 公開圖片須被公開商品引用；登入員工可預覽 |

舊員工 /api/operations/record/delete、/api/crm/inquiry/delete、/api/catalog/delete 均拒絕寫入（403），不再刪除。寫入成功但刷新失敗時保留成功訊息。

## 商品圖片

先建立啟用分類，再建立商品。單價非負、最多四位小數且小於 100000000000000；有商品的分類禁止刪除。圖片接受 JPEG／PNG／WebP、最大 5 MiB，檢查 Base64 及檔頭，採隨機檔名儲存 data/product-images。未選新圖保留原圖，交易失敗移除本次新增檔；換圖及刪除後保留舊檔，避免破壞其他讀取中的請求。

## 新增狀態表與 3NF

| 狀態表 | 唯一外鍵 | 作者來源 |
| --- | --- | --- |
| OperationStates | OperationSubmissionId → OperationSubmissions.Id | 原日報 EmployeeNo |
| AnnouncementStates | AnnouncementNo → Announcements.AnnouncementNo | CreatedByNo → Employees.EmployeeNo |
| InquiryStates | CustomerInquiryId → CustomerInquiries.Id | CreatedByNo → Employees.EmployeeNo |

一對一狀態表只保存作廢／封存、人員編號與時間，不改動既有主表欄位順序。姓名／部門透過關聯取得，不重存主表內容；沒有多值欄位或傳遞相依。交易對交易以 Id 關聯，對主檔以 No 關聯。

各表使用 Id INT IDENTITY 主鍵，其他欄位 NULL，NVARCHAR 文字預設 SPACE(0)，BIT IsVoid／IsArchived 預設 0，末兩欄固定 Remark、CreateTime DEFAULT GETDATE()。尚未發生的員工關聯在 INSERT 明確填 NULL，避免空白預設違反外鍵；CHECK 限制封存必須已作廢。作廢及封存時間使用 SQL Server SYSUTCDATETIME()。

既有 Company 需由維運審閱並明確執行 CreateTables.sql 末端新增狀態表區段，不回填舊作者，一般啟動不自動建表。queries.json 更新後須重新編譯 Go，並同步 Python、HTML、CSS、JS。未套用新狀態表前，不能視為新流程已上線。

## 官網統計與固定工具

主視覺顯示專業成員、營運部門、總公告數量、總商品數量；兩個總數僅計目前公開有效項目，不包含草稿、停用、作廢或封存。每 15 秒及頁面重獲焦點時更新，失敗保留上次數值重試。

publicQuickTools 位於 public-header 內，與 public-nav 同層，固定右下角提供 Top 與快捷選單；桌面 981px 以上使用 character-sprite.png 立繪及相對比例定位按鈕，頁尾背景使用 public-footer.png。Escape、外部點擊或選取後會關閉，Top 遵守減少動態效果偏好。導覽列模糊移到偽元素，避免限制固定工具的定位。

## 資料表與部署

新增 `Announcements`、`ProductCategories`、`Products`，定義集中於 `database/CreateTables.sql` 的「公告與商品維護」區段，後續另有三張作廢／封存狀態表。遵循 `agents/DATABASE.md`：Id INT IDENTITY 主鍵、其他欄位允許 NULL、主檔唯一 No、NVARCHAR 文字、DECIMAL(18,4) 單價、BIT IsActive，末兩欄為 Remark、CreateTime。商品以 CategoryNo 外鍵關聯分類，不以分類 Id 關聯。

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

全員可新增公告並指定發布勾選；商品／分類的新增與編輯限營運部及資訊部，完整管理另由管理員執行。新增公告／分類／商品 API 未提供 CRM 式 request_id 防重；回應不明時應先重新查詢確認，不能宣稱所有新增操作重試都具冪等性。

公告、分類、商品的 CreateTime 預設為 SQL Server GETDATE()，與 CRM 的 SYSUTCDATETIME() 不同；本次依結構記錄此差異，不更改時間欄位或既有資料。主檔編號由伺服器產生且 UPDATE 不改編號；SQL 的 IF NOT EXISTS 不會升級已建立的舊表。

2026-12-18 的既有實作使用本機替身與假 API 瀏覽器驗證，未連正式資料庫、執行 DDL、永久刪除正式資料或部署；SQL Server 並行與正式環境仍待驗收。

## 前端來源對照

| 功能 | 目前來源 |
| --- | --- |
| 營運日報、公告、分類及商品維護 | `page/static/js/sales.js`、`page/sales.html` |
| CRM／營運共用清單與明細 | `page/static/js/crm/record-editor.js`、`page/static/css/crm/record-editor.css` |
| 官網公告與商品讀取 | `page/static/js/index/public-catalog.js`、`page/index.html` |
| MIS 公告／商品 | `page/static/js/mis/catalog-maintenance.js`、`page/mis.html` |
| 員工管理待審佇列 | `page/static/js/staff/review-queue.js`、`page/static/css/staff/review-queue.css`、`page/staff.html` |
| 官網快捷工具 | `page/static/js/index/quick-menu.js` |
| 其他頁面共用範本繫結 | `page/static/js/api/template-view.js` |

RecordEditor 與 PublicCatalogController 直接複製各自 HTML 中的 template，未使用 TemplateView 的 slot 繫結。調整共用範本工具不等於這兩個控制器會自動改變；修改列或商品卡片時，須檢查各自查找的 data 屬性與範本 ID。這些模組不需前端打包，但容器內來源由映像提供，更新仍需重新建置網站映像。

## 目前讀取範圍與核對界線

員工日報清單是「授權據點的全部日報」，不是只列本人資料；原作者限制仍適用補件回覆與一般員工作廢。作廢日報、公告、諮詢仍留在員工清單供唯讀查看，封存後才排除；MIS 公告管理另可讀封存紀錄。分類與商品沒有加入作廢狀態，永久刪除仍走管理維護 API，不能套用日報／公告／諮詢的三種 resource。

一般啟動、健康 API 與 Jenkins 映像建置都不會補建三張狀態表，公開諮詢建立與公告查詢也已使用這些表。既有庫須先核對必要主檔及狀態表，再同步更新 Go 內嵌查詢、Python 與前端；只套用原公告／商品三張表仍不足。

2026-12-19 只依目前原始碼與檔案更新文件，未重跑 2026-12-18 的替身／假 API 驗證，亦未連正式資料庫、執行 DDL 或部署。

`GET /api/operations/mine` 是個人紀錄入口：先套用目前部門據點與封存篩選，再只回傳登入員工本人的日報；與 `/api/operations/records` 的據點內全部日報清單不同。
