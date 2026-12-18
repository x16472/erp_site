# 專案檔案盤點與精簡紀錄

本次文件核對：2026-12-19。以下數量與清理結果屬於 2026-12-13 的歷史紀錄；現況差異見文末，本次未刪除檔案。

盤點日期：2026-12-13。範圍為目前工作區、Git 追蹤檔案、Go／Python 匯入、HTML／CSS／JavaScript 引用、啟動與容器建置設定，以及本機工具目錄。沒有連線正式資料庫、更新容器或停止既有網站。Phoenix 指定員工 CSV 不得更動，本次保留所有 CSV 與包含它們的備份。

## backend.proto 尚未棄用

`backend/proto/backend.proto` 定義兩個仍使用中的服務：

| 服務 | 作用 | 目前使用位置 |
| --- | --- | --- |
| PythonWorker.Handle／Control | Go 將 HTTP 請求交給 Python，控制初始化與停止 | `backend/internal/server/http.go`、`worker.go`、`backend/src/erp/worker.py` |
| Database.Execute | Python 透過 Go 執行受限查詢及交易 | `backend/cmd/erp/main.go` 註冊服務、`database/data.go` 實作、`backend/src/erp/database_client.py` 呼叫 |

契約經 `backend/tools/generate_rpc.py` 產生四個檔案：

- `backend/rpc/backend.pb.go`
- `backend/rpc/backend_grpc.pb.go`
- `backend/src/erp/rpc/backend_pb2.py`
- `backend/src/erp/rpc/backend_pb2_grpc.py`

Go 編譯與 Python 匯入使用上述產生檔，因此啟動時不需要讀取 `.proto`，Docker 也不必複製契約原始檔。然而修改服務或訊息欄位仍必須從它重新產生兩種語言的介面，不能因為未在啟動路徑讀取就刪除。四個產生檔、產生器、`requirements-dev.txt`、gRPC／protobuf 相依套件均保留。產生步驟見 [README](../../Readme.md) 的「開發與驗證範圍」。

## 已移除的來源與靜態資源

| 路徑 | 判定依據 | 移除後影響 |
| --- | --- | --- |
| `database/RenumberTrainingQuestions.sql` | 已停用，只剩註解與拒絕執行的 THROW，沒有啟動或建置引用 | 不再提供題號重編檔案；不變動現有資料庫或永久編號保護 |
| `page/static/js/canvas/sql-worker.js` | 零位元組，沒有 import、Worker 建立或 HTML 引用 | 不影響目前 SQL 分頁骨架；SQL 執行功能仍未實作 |
| `page/static/ico/Github-Octicons-Cache-16.ico` | 全工作區來源與設定查無檔名引用 | 移除閒置圖示 |
| `page/static/png/product/` 的十張圖片 | 查無資料夾及各檔名引用，目前網站設定亦沒有產品圖片路徑欄位 | 移除未使用素材，不改其他圖片或頁面功能 |

移除的產品圖片為 `bare_crimp.png`、`diagonal_pliers.png`、`european_crimp.png`、`hex_wrench.png`、`screw_-.png`、`screw_x.png`、`tape_measure.png`、`tool_wiha260.png`、`tool_wiha261.png`、`wire_cutters.png`。

以上共 13 個 Git 追蹤檔案、1,304,569 位元組，約 1.24 MiB；可從 Git 歷史取回。引用判定限於目前工作區，不代表外部使用者從未直接存取過這些靜態網址。

## 已清理的本機工具與產物

這些項目原本已由 `.gitignore` 排除，本機刪除不會隨 Git 推送至其他電腦。

| 路徑 | 檔案數 | 邏輯大小（位元組） | 原因與重建方式 |
| --- | ---: | ---: | --- |
| `.deps/go-cache/` | 4,134 | 180,519,818 | 舊 Go 建置快取，非目前 `go env GOCACHE`；日後建置可重建 |
| `.deps/go-venv/` | 1,811 | 105,827,594 | 舊重複 Python 環境，pyvenv.cfg 指向本機未安裝的 Python，啟動腳本與執行中程序均使用 `.venv`；開發套件改依 requirements-dev.txt 安裝 |
| `.deps/uv-cache/` | 1,446 | 105,682,756 | 套件安裝快取；不刪目前 `.venv` 內套件，日後安裝可能須重新下載 |
| `.deps/go-playground/build/` | 1,707 | 106,237,765 | Go Playground 中間建置快取，可由既有 build.ps1 重建 |
| `.deps/go-playground/editor-check.wasm` | 1 | 37,609,558 | 沒有來源引用的檢查產物 |
| `.deps/go-playground/golang.wasm` | 1 | 36,931,111 | 壓縮前中間產物；網站實際載入的 golang.wasm.gz 保留 |
| `.deps/pyodbc-5.2.0.dist-info/` | 7 | 4,496 | 舊 ODBC 套件中繼資料；正式 Python 不再直接連接資料庫 |
| `.deps/pyodbc.cp312-win_amd64.pyd`、`pyodbc.pyi` | 2 | 167,425 | 舊 Python 3.12 ODBC 二進位及型別檔，目前為 Python 3.11＋Go SQL Server 驅動 |
| `.deps/python/` | 2 | 1 | 空殼工具目錄，只剩忽略檔及鎖定檔 |
| `.deps/tmp/` | 0 | 0 | 空目錄 |

連同來源與素材共移除 9,124 個檔案，邏輯大小 574,285,093 位元組，約 547.68 MiB。這是檔案長度加總，不保證等於磁碟實際釋出空間，壓縮與硬連結等因素可能造成差異。未另存一份刪除備份，以免複製快取抵銷清理效果。

## 保留項目及原因

| 項目 | 保留理由 |
| --- | --- |
| `.venv/`、`.deps/python-runtime/` | 本機正在使用；`.venv/pyvenv.cfg` 的 home／executable 實際指向 `.deps/python-runtime/`，不能整包刪除 `.deps` |
| `bin/erp-site.exe` | start.bat 使用，且盤點時程序正在執行；未重建或覆寫 |
| `.deps/bin/` | Go protobuf 產生器，仍可配合 generate_rpc.py 使用 |
| `.deps/go-mod/`、`.deps/go-playground/modules/`、`gopath/` | 已下載的模組與工具鏈，保留離線重建能力；不是網站執行資源，也不等於棄用來源 |
| `.deps/cleanup-20261031/` | 含已退役的資料庫搬移工具及舊程式，但同時含 erp.db、Product.db 等歷史資料；本次整包保留，不推定資料可拋棄 |
| `.deps/structure-backup-20261030/` | 舊結構備份中包含 staff.csv 與 Company_Schema.sql，依員工 CSV 保留要求不更動 |
| `.deps/env-before-company-primary.env`、`omv-host-key.pub`、`agent.md` | 歷史設定、主機金鑰及規範副本；不屬於執行入口，但不在未確認保存價值時刪除 |
| `data/`、`secrets/`、`.env` | 文件來源、處理結果、憑證與現用設定，不屬於廢棄程式；未讀取或更改秘密內容 |
| `page/static/staff/` | 由員工資料與 API 動態組合圖片網址，SeedEmployees.sql 亦有對應，不能只依 HTML 搜尋判定未使用 |
| `page/static/golang-runtime/` | Go Playground 動態載入 WASM、wasm_exec.js 及授權文件，均保留 |
| `database/queries.json`、`normalized_queries.json` | Go 分別內嵌查詢目錄並依結構套用，並非可以互刪的重複資料 |
| 盤點當時其餘八份 SQL | 包含新庫初始化、種子資料及人工選用的 RPG／題庫維護用途；未自動執行不等於已棄用 |
| SQL Playground 的 HTML 與 sql.js | 盤點當時仍是骨架，故保留；目前已實作伺服器 SQLite，詳見文末 |
| backend 各層 `__init__.py` | Python 套件邊界，Docker 也明確複製部分檔案；空檔不等於廢棄 |
| `backend/deploy/` 與 systemd 文件 | 仍保留為替代部署方式，不因主要使用 Docker 就擅自移除 |
| `agents/`、`CHANGELOG.md` | 開發規範、設計與歷史紀錄，不因未被程式引用就刪除 |
| `.vscode/` | 本機個人設定未改動；仍可見已失效的 backend.app／backend.doc 偵錯入口，後續需另行更新設定，並非仍有那些 Python 入口檔案 |

本次保留所有原先未提交修改，包含 CRM 頁面、路由、控制器、登入與其他頁面變更。未加入測試程式、安裝套件、執行資料庫 SQL 或更動正式部署。

## 驗證結果

- `go vet ./...`、`go build -mod=readonly ./...` 通過；使用暫存目錄作為 Go 建置快取、保留的 `.deps/go-mod` 作為模組目錄，停用模組下載，未覆寫 bin 執行檔。
- 16 份 Python 原始碼 AST 語法檢查及 `.venv` 的 `pip check` 通過，未產生專案內 Python 位元碼快取。
- 56 處 JavaScript 相對模組／URL 引用、141 處 HTML／CSS 本機引用均無缺檔；本次修改文件中的本機連結檢查通過。
- `git diff --check` 通過，僅有 Git 的 LF／CRLF 轉換提示。
- 再次確認 `.deps/structure-backup-20261030/staff.csv` 保留，大小 4,446 位元組、修改時間仍為 2026-08-18；未寫入任何 CSV。

上述為靜態與建置檢查，未重新啟動網站、進行瀏覽器流程驗收、建置容器或驗證正式資料庫。

## 2026-12-17 現況補充

本次重新核對工作區來源與部署設定，沒有重跑上方的清理、建置、套件檢查或歷史資料雜湊，也沒有操作 CSV／備份。歷史表格中「已移除」不代表現在可依該表再次刪除資料夾。

| 項目 | 目前狀態 |
| --- | --- |
| SQL Playground | sql.js 與 backend/src/erp/sql_playground.py 已實作 API、物件總管、CRUD 範本與原生 SQLite 交易；原先空的 sql-worker.js 仍不存在，工具不使用瀏覽器 SQL Worker |
| database/ | 有九份 SQL，新增 CustomerInquiryTables.sql；Go 內嵌查詢、種子 SQL、Playground.db 與歷史 Product.db 用途不同，不能整批清理 |
| SQLite 檔案 | Playground.db 與 Product.db 在本機存在但由 Git 排除；本次只核對存在與路徑，未開啟內容。Playground.db 在 Docker ignore 中有例外，需核對映像與執行期掛載 |
| 前端樣式 | 每頁使用同名 CSS；Canvas 樣式在 css/canvas/，考試基礎與浮動樣式在 css/exam/，共用參數在 theme.css |
| 工作面板 | 六分頁：SD、Go、Python、SQL、IP／遮罩、冒險；冒險目前是 pl6，IP 工具在 ipmask.js |
| CRM | contact-form.js、captcha.js、crm.js 與 crm.py／contact.py 提供公開接收、後端驗證及全員工查閱，不提供追蹤更新 |
| SOP | 來源除 data/exam/ 外，還有 data/raw/sop/ 上傳目錄及 data/processed/sop/ 轉檔快取；都須保留並依實際掛載備份 |
| 部署差異 | Compose 對 /app/data 重複宣告，正規化選 named volume，但 Jenkins 檢查仍要求 bind；資料與程式不可因配置衝突而直接刪除或搬移 |

新功能與資料維護詳見 [SQLite](../../page/docs/sql-playground.md)、[CRM](crm.md)、[SOP 上傳](sop-upload.md) 與 [部署差異](jenkins-omv.md)。.deps、.venv、data、secrets、.env 及員工照片仍不能僅憑未被文字搜尋命中就判定可刪。

## 2026-12-18 來源再核對

本輪僅允許修改 Readme.md 與 docs Markdown；Jenkinsfile、agents/history.md 與其他檔案均未修改，也未執行清理或搬移。上方 2026-12-13 的刪除數量及 2026-12-17 的盤點／驗證均保留原日期，並非本輪重新執行的結果。

- 目前已有 backend/src/erp/catalog.py、page/static/js/crm/record-editor.js、page/static/js/index/public-catalog.js 及 page/static/css/crm/record-editor.css，分別支援公告／商品業務、共用清單／明細與官網顯示；sales-catalog.md 為目前新維護說明。
- 一般素材由 page/static 根目錄搬至 png/，新增 character.png；原 static/appicon.png 等路徑不存在，不應恢復舊引用。商品圖在 data/product-images，與一般素材分開。
- Compose 保留重複 data 目標與新增 product_images volume；後者掛載位置不同於程式實際保存路徑。Jenkins 已加入正規化掛載比對，不自行遷移來源或刪除 volume。
- 原有未提交的 Python、SQL、HTML、CSS、JavaScript 及圖片更動維持原狀；本次只核對文件、模組／靜態引用及檔案雜湊，沒有重跑先前的隔離掛載案例，未替正式環境驗收。

目前來源與新限制詳見 [營運／公告／商品](sales-catalog.md)、[前端版面](../../page/docs/frontend-layout.md) 及 [Jenkins／OMV](jenkins-omv.md)。

### 目前前端路徑對照

以下為工作區現況，不是本輪執行的搬移或刪除：

| 舊模組位置（相對於 page/static/js/） | 目前位置 |
| --- | --- |
| contact-form.js、captcha.js | index/ 下的同名檔案 |
| manuals.js | exam/manuals.js |
| adventure-editor.js、adventure-form.js | mis/ 下的同名檔案 |
| adventure.js、sd_prompt.js、ipmask.js | workflow/ 下的同名檔案 |
| canvas/golang.js、golang-worker.js、python.js、python-worker.js、sql.js | workflow/canvas/ 下的對應檔案 |
| canvas/fight.js、pacman.js、teris.js、setup.js | game/canvas/ 下的對應檔案 |
| media/ | game/media/ |

另有共用 api/template-view.js 與 crm/record-editor.js。HTML template 是部分控制器的執行相依；不能因為範本在瀏覽器初始畫面未顯示，便視為未使用。歷史空白 sql-worker.js 的移除紀錄保留原路徑；目前 SQL 控制器不使用該 Worker。

## 2026-12-19 工作區現況

本輪只更新 Readme.md 與 backend/docs、page/docs 的 Markdown，不執行清理。上方刪除數量、雜湊、建置與測試結果維持原日期。

| 新增／調整 | 目前用途 |
| --- | --- |
| backend/src/erp/lifecycle.py | 部門據點、狀態鎖定、作廢及管理員永久處置 |
| js/staff/review-queue.js、css/staff/review-queue.css | 員工管理的待審佇列 |
| js/mis/catalog-maintenance.js | MIS 公告與商品維護 |
| js/index/quick-menu.js、png/character-sprite.png | 官網固定快捷選單與桌面立繪 |
| png/public-footer.png | index.css 目前使用的頁尾背景；JPG 仍保留 |
| css/mis/adventure-editor.css | mis.css 已引用；原 css/adventure-editor.css 已移除 |
| css/workflow/adventure.css | 檔案存在，但目前 HTML、CSS、JS 無載入引用；冒險版面仍有 workflow.css 規則 |

表內前端路徑相對於 page/static/。檔案目前未被引用不構成刪除授權；character.png、public-footer.jpg、資料庫、文件與既有備份均維持原狀。狀態表定義只是來源內容，不代表正式 Company 已套用。
