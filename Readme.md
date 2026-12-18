# 銀盾共同體營運中心

核對日期：2026-12-19。

銀盾共同體營運中心整合企業官網、員工工作台與 MIS 後台，提供出勤管理、營運填報、CRM 諮詢接收、教育訓練與企業宣導功能。前端使用原生 HTML、CSS 與 JavaScript，後端由 Go 提供 HTTP、程序管理與 SQL Server 存取，Python 3.11 透過私有 gRPC 執行既有業務邏輯，業務資料存放於 SQL Server。

Phoenix 已確認網站 Docker 部署於 OMV（`10.10.0.4`），採用專案的 Alpine Linux 容器設定，搭配 Cloudflare Tunnel 與既有 MSSQL 容器。Go 管理 Python 3.11 gRPC 工作程序，Jenkins 在容器內執行靜態檢查及映像建置，詳見 [Jenkins 與 OMV 容器部署](backend/docs/jenkins-omv.md)。另保留 Windows 本機啟動與 [OMV systemd 替代部署方式](backend/docs/omv-systemd.md)。本文件依專案原始碼、設定與 Phoenix 提供的部署現況整理；Jenkins 自動更新流程仍須完成 Job 設定後實際驗證。

## 功能總覽

| 功能 | 說明 |
| --- | --- |
| 企業官網 | 企業資訊、四大產業據點、公開員工資料與部門篩選、合作資訊與地圖；後台可調整首頁文字與四種視覺主題；營運頁可維護社群公告、商品分類、商品與圖片 |
| 客戶諮詢與 CRM | 官網表單、四位驗證碼與防重受理；全體已登入員工可新增、分類查閱並依電話／郵件另行聯繫，資訊部可更正；發表者及資訊部可作廢，管理員確認後永久刪除／封存 |
| 員工入口 | 以有效員工編號登入，可選擇上班打卡或僅進入系統 |
| 工作台與出勤 | 伺服器校時、出勤狀態、上下班打卡與常用入口 |
| 員工管理 | 組織架構、員工搜尋與明細、員工照片、部門維護、打卡紀錄與待審佇列；管理員審核日報及處置已作廢資料 |
| 營運填報與商品 | 日報依部門據點查閱，作者／資訊部可作廢；全員新增公告，商品／分類由營運部及資訊部新增、編輯；管理員負責最終處置與完整管理 |
| 教育訓練 | 分類練習、伺服器校時倒數模擬考、自動儲存與到期交卷、續作、錯題本、術科申論及 SOP 文件查閱 |
| 文件與題庫 | MIS 上傳 SOP 來源、同步與狀態維護、題目附圖、題目草稿審核、科目與章節維護、題目發布與停用 |
| 工作面板 | SD 參數讀取、Go WASM Playground、Python 3.11 瀏覽器 Playground、伺服器 SQLite Playground，以及 IPv4／遮罩與子網路切割 |
| 企業宣導與遊戲 | YouTube、BiliBili、ニコニコ、Douyin、TikTok 分頁播放與標題解析、YouTube 縮圖下載，以及俄羅斯方塊、小精靈與星際戰機 |
| 穿越冒險 RPG | 員工身分穿越異世界冒險，同事映射為劇中 NPC，包含探險、對話、生活打工、回合戰鬥與多結局章節；MIS 提供視覺化劇本工作區 |
| MIS 後台 | 官網設定、公告及商品完整維護、資料表查閱、申論審核、教育資料管理、冒險世界劇本設計與版本發布；日報審核入口已移至員工管理 |

學科題型包含單選、多選與閱讀；已移除程式碼填空與連連看設定，術科申論由管理員人工審核。模擬考交卷前不回傳正解與解析，作答紀錄保留題目快照。模擬考開始、到期及作答期限以 SQL Server UTC 為準，API 明確提供時區與伺服器時間；瀏覽器倒數不依賴裝置時鐘，每 60 秒校時。作答選項變更自動儲存，到期交卷失敗可重試，續作沿用原期限。寬度 680px 以上時，剩餘時間與題號導覽會移入獨立的右側浮動容器，捲動題目仍可查看；題號過多可在面板內捲動。手機版維持原本配置。

## 前端介面與資源

前端採原生 HTML、共用 CSS 與 JavaScript ES Modules，不需要 Node.js 或前端打包工具。請透過 Go 提供的 HTTP 網址或 Cloudflare Tunnel 網址使用，讓模組載入、同來源 API 與工作階段驗證正常運作。

共用與各頁 CSS 放在 `page/static/css/`，JavaScript 模組放在 `page/static/js/`；遊戲功能放在 `page/static/js/game/canvas/`，工作面板與 module Worker 放在 `page/static/js/workflow/canvas/`。一般圖片與預設圖集中 `page/static/png/`，包含 appicon、background、hero-card、public-footer 與 character；圖示、員工照片及 Go WASM 執行資源分別放在 `ico/`、`staff/`、`golang-runtime/`。商品上傳圖由 API 讀取 `data/product-images/`；`page/static/golang-runtime/` 的配套 `wasm_exec.js` 隨執行資源保留。

各頁以同名 JavaScript 作為控制器入口，分支放在同名資料夾，例如 `mis.js`／`mis/`、`exam.js`／`exam/`、`index.js`／`index/`。頁面框架與可重複的 template 定義在對應 HTML；動態內容以範本複製、文字節點或 DOM API 組合。部分控制器使用 ES6 類別，其他入口仍以物件管理初始化與事件；共用範本繫結放在 `api/template-view.js`，API 請求與登入驗證仍由 `api.js` 負責。完整樹狀結構見 [前端版面與主題維護](page/docs/frontend-layout.md)。

每個 HTML 只載入同名 CSS 與 script.js；頁面 CSS 引用 style.css 及需要的功能樣式，由 body 的 data-page 指定頁面控制器。以 home.html 為例，主題與分頁由核心先初始化：

```html
<link rel="stylesheet" href="./static/css/home.css">
<script type="module" src="./static/js/script.js"></script>
```

桌面與手機共用上述資源，手機版透過 CSS 媒體查詢調整配置。搬移檔案時也須核對模組 import、Worker、CSS 圖片與 Go 靜態路由；詳細規則見 [前端版面與主題維護](page/docs/frontend-layout.md)。

- 公開官網包含企業理念、四大產業據點、部門篩選名冊與合作資訊。據點圖片使用 `page/static/png/company/` 的相對路徑，可隨網站部署位址載入。
- MIS 官網設定提供銀盾藍（`shield`）、勳章紅（`medal`）、鋼鐵灰（`steel`）及專業白（`white`）四種主題，並提供首頁預覽。
- 八個內部業務頁面共用「工作台、營運日報、顧客管理、題庫練習、工作面板、宣導影音、員工管理、後台管理」側邊導覽。一般頁面側欄標示「內部使用」，員工管理與 MIS 則標示需管理員登入。
- 內部頁面統一內容寬度、卡片間距與表單樣式，透過 CSS 媒體查詢調整窄螢幕的導覽、欄位、員工清單與縮圖排列。
- 員工入口以醒目時鐘、員工編號及兩種進入方式呈現；題庫、員工管理、MIS、宣導影音與工作面板將分頁導覽置於頂部狀態列。

## 系統架構

```mermaid
flowchart LR
    Browser[瀏覽器] --> Go[Go HTTP 主程式]
    Cloudflare[Cloudflare Tunnel] --> Go
    Go -->|gRPC：API 與控制| Python[Python 3.11 業務服務]
    Python -->|gRPC：查詢代碼與參數| DB[Go 資料存取層]
    DB --> SQL[SQL Server]
    Go --> Pages[page 靜態資源]
    Python --> Files[照片與來源文件]
    Python --> SQLite[database/Playground.db 獨立練習資料]
```

唯一後端入口為 `backend/cmd/erp/main.go`；`database/data.go` 管理 SQL Server 連線池、參數化查詢與交易。SQL 本文集中於 Go 內嵌的查詢目錄，Python 不載入 SQL Server 驅動、不開 HTTP 服務；SQLite Playground 另以 Python 標準 `sqlite3` 存取固定練習檔。兩個內部 gRPC 端點僅綁定 `127.0.0.1` 的動態埠，並驗證每次啟動產生的權杖。Go 管理 Python 生命週期、請求期限與交易清理。

Python 保留輸入驗證、工作階段、CSRF、教育訓練、文件解析及影音解析。HTTP API 路徑與 JSON 契約沿用既有介面；POST 以 `match-case` 分派公開、員工與管理員路由，集中對應的身分及 CSRF 驗證。Python 程序停止會使 Go 結束，由 systemd／Compose 重啟。工作階段仍在記憶體中，重啟後須重新登入。

## 專案結構

```text
erp_site/
├─ backend/                      # Go／Python 後端、gRPC、部署及後端文件
│  ├─ cmd/erp/main.go            # Go 網站入口
│  ├─ internal/                  # 設定、HTTP 與程序管理
│  ├─ rpc/、proto/               # Go／Python 共用 gRPC 契約
│  ├─ src/erp/                   # Python 業務與文件解析
│  ├─ deploy/、docs/             # 部署範本與操作文件
│  └─ tools/                     # gRPC 程式產生器與手動打卡工具
├─ page/                         # 官網、前後台頁面與靜態資源
│  ├─ static/
│  │  ├─ css/                   # 共用、各頁與 mis/、staff/ 等功能樣式
│  │  ├─ js/                    # script.js、同名頁面入口與共用 API
│  │  │  ├─ api/、crm/          # 範本工具、CRM／營運共用編輯器
│  │  │  ├─ index/、exam/、mis/ # 官網、SOP、公告商品及冒險編輯器
│  │  │  ├─ staff/             # 管理員待審佇列與永久處置
│  │  │  └─ game/、workflow/   # 影音／遊戲、工作工具與 Worker
│  │  ├─ golang-runtime/        # Go WASM、wasm_exec.js 與授權文件
│  │  └─ ico/、png/、staff/      # 圖示、圖片與員工照片
│  └─ docs/、tools/              # 前端說明與瀏覽器 WASM 建置工具
├─ data/                         # 文件來源、原始檔與處理結果
├─ database/                     # Go 資料庫存取、SQL 查詢目錄、建表及初始資料
├─ agents/                       # 專案規範與依日期續寫的修改紀錄
├─ go.mod、go.sum                # Go 相依套件
├─ requirements*.txt             # Python 執行／開發相依套件
├─ start.bat、start.sh            # 執行預先編譯的 Go 主程式
└─ dockerfile、docker-compose.yml # Alpine Linux 與 Cloudflare Tunnel 容器
```

資料庫實體表遵循 [資料庫規範](agents/DATABASE.md)，既有 API 使用的 `Company_*` 名稱由相容檢視表提供。資料庫搬移、回復、盤點及演練工具已移除；建表與初始資料保留於 `database/`。專案目前不保留自動測試目錄。

檔案用途、棄用判定與本機清理結果見 [專案檔案盤點與精簡紀錄](backend/docs/project-cleanup.md)。`backend/proto/backend.proto` 仍是 Go／Python gRPC 的共用契約；執行期使用其產生檔，不代表契約原始檔已棄用。員工 CSV 與歷史資料備份維持保留。

## 環境設定

目前主要資料庫為`Company`，員工與部門由新資料表維護；初始資料為 22 位員工及 6 個部門，之後透過員工管理新增、修改及停用。

各種執行方式都需要可連線的 SQL Server，以及專案根目錄的 `.env`。設定欄位如下，請自行填入實際值：

| 欄位 | 用途 |
| --- | --- |
| `DatabaseIP` | SQL Server 位址；容器部署時須能從容器內連線 |
| `DatabasePort` | SQL Server TCP 連接埠 |
| `DatabaseName` | 使用的資料庫名稱 |
| `DatabaseUser` | 資料庫帳號 |
| `DatabasePassword` | 資料庫密碼 |
| `BackendWebAdminUser` | MIS 管理員帳號 |
| `BackendWebAdminPassword` | MIS 管理員密碼 |

資料庫與管理員設定由程式直接讀取 `.env` 檔案，僅設定同名的作業系統環境變數無法取代此檔案。程式未使用 `DatabaseDriver` 欄位，SQL Server 驅動由 `go.mod` 管理，無須 Python SQL／ODBC 套件。

一般啟動不執行 DDL；Go 以 database/SeedEmployees.sql 一次性建立員工及部門，重啟不覆寫後台維護內容；database/SeedOperationCategories.sql 另補齊必要日報類別，只新增缺少的類別，不覆寫既有設定。執行期不讀取 CSV。文件預設自動同步，可用 --skip-doc-sync 略過。全新資料庫可明確執行 --init-db，由 database/CreateTables.sql、SeedOperationCategories.sql、SeedData.sql 及業務初始化建立必要資料；現有 Company 不需重新初始化。

## OMV Alpine 容器與 Jenkins

網站使用 `python:3.11-alpine3.22`，目前 Dockerfile 的 Go 階段指定 `golang:1.27-alpine`（`go.mod` 最低為 1.23.0），以多階段建置產生 Linux 執行檔，對外入口搭配 `cloudflare/cloudflared:2026.10.5`。目前支援 `linux/amd64`；既有 MSSQL 容器獨立運作，Compose 不建立或修改資料庫服務。

- Jenkins agent 標籤為 `linux-docker`，安裝 Git、Docker Engine 與 Compose v2。Pipeline 約每五分鐘檢查 GitHub `main` 更新，依序執行 Go vet、映像建置及既有網站容器更新，等待健康檢查通過；自動測試檔案及其 CI 階段維持移除。
- `.env` 於執行時唯讀掛載到 `/app/.env`，不進入映像；資料庫位址使用容器可連線的 OMV 主機位址與 MSSQL 已發布埠，不能使用 `127.0.0.1` 代表另一個容器。
- `database/` 以 bind mount 掛載至 `/app/database`，保存 `Playground.db` 與 SQLite 日誌；啟動仍須讀取該目錄的種子 SQL。員工照片使用 `staff_photos` named volume；新增 `product_images` 掛載於 `/app/page/static/product-images`，但程式實際商品圖目錄仍是 `/app/data/product-images`，兩者不同。
- Compose 對 `/app/data` 同時宣告 `./data` bind mount 與 `data` named volume；本機正規化採用 named volume，Jenkins 現以 Compose 正規化結果比對既有容器的型別、來源及讀寫模式，來源不同會停止。重複宣告仍保留於 Compose，詳見部署文件。
- Go 監聽 `8080`，主機僅發布 `127.0.0.1:8080`，供主機本機存取。Cloudflare Tunnel 使用同一 Compose 網路的 `http://erp_service:8080`。
- Tunnel 命令使用未納版控的 `secrets/cloudflared-token.txt`，另有 `TUNNEL_TOKEN=${CLOUDFLARED_TOKEN}` 環境設定；兩個來源需由維運核對，不在文件保存值。Cloudflare 後台設定公開網域路由。外部 HTTPS 由 Cloudflare 提供，容器之間使用 HTTP。
- 容器包含 LibreOffice Writer、Tesseract 英文與繁體中文資料；PyMuPDF 1.26.4 在 Alpine 由原始碼編譯，首次建置需較多時間與記憶體。
- 健康檢查使用 `/api/health`，涵蓋 Python 與 SQL Server；網站健康後才啟動 Tunnel。Docker 健康檢查失敗本身不會觸發容器重啟。

以下是手動部署指令。須先依 [部署文件](backend/docs/jenkins-omv.md) 核對掛載／Jenkins 差異與 Go 映像標籤，再準備 `.env`、Tunnel token 及 Cloudflare 路由；完成前不應直接更新既有服務。本次未驗證完整映像建置。

```bash
docker compose build erp_service
docker compose up -d
docker compose ps
docker compose logs --tail 100 erp_service cloudflared
```

預設網站映像為 `erp-site:latest`；Jenkins 使用個別建置標籤，詳細使用方式見部署文件。Jenkins agent 必須使用 OMV 既有 Docker daemon；填妥 `OMV_DEPLOY_DIR`、`OMV_COMPOSE_PROJECT` 後可自動更新 `erp_service`，不操作現有 Tunnel 或 MSSQL，也不使用 SSH／registry。儲存庫已確認為 `https://github.com/x16472/erp_site.git`，憑證 ID 與未知部署參數留空，設定步驟見部署文件。成功版本配置保存於部署目錄的 `.jenkins-deploy/`，手動維護應沿用該版配置與映像標籤。既有 systemd 網站若占用 8080，切換前需先由維運人員停用，避免兩份網站同時執行。

## Windows 本機執行

手動模擬打卡另使用獨立的 [批次工具](backend/tools/manual-attendance/Readme.md)，點兩下 `backend/tools/manual-attendance/simulate-attendance.bat` 即可執行。工具直接寫入 `dbo.AttendanceRecords`，不啟動網站、不併入主程式；上午為上班、下午為下班，以執行當下本機時間逐人累加 1～600 秒，排除 K002、K020 與停用員工。可加 `--preview` 只預覽、不寫入。

需要 Go 1.23+ 與 Python 3.11；啟動腳本不會自動下載套件或重新編譯。

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
go mod download
go build -trimpath -o bin/erp-site.exe ./backend/cmd/erp
.\start.bat --check
.\start.bat --host 0.0.0.0 --port 8080 --skip-doc-sync
```

`--check` 檢查 Python 版本與套件匯入，不連線資料庫。一般啟動必須先備妥既有或已初始化的 SQL Server。`start.bat` 預設使用 `0.0.0.0:80`，`start.sh` 預設使用 `0.0.0.0:8080`；命令列 `--host`／`--port` 優先於作業系統環境變數 `WEB_HOST`／`WEB_PORT`。`ERP_PYTHON` 或 `--python` 可指定 Python 3.11 的絕對路徑；這些啟動變數不從 `.env` 載入。

`start.bat` 與 `start.sh` 都會傳入 `--allow-lan-http`，供 HTTP 啟動使用。命令列解析仍限制此模式的監聽位址，但目前 Go HTTP 層的私有／回送來源檢查已註解停用，不能視為來源存取控制。登入 Cookie 保留 HttpOnly 與 SameSite；目前只有 Go 直接處理 TLS 時設定 Secure，`--tls-proxy` 或 Cloudflare Tunnel 的 HTTP 轉送不會使其自動帶上 Secure。部署時的來源隔離由實際網路設定負責，Compose 主機埠僅綁定回送位址。

啟動紀錄會列出實際 `.env` 路徑及資料庫主機／名稱，不輸出帳密。網站使用專案根目錄的 `.env`，不自動切換或建立其他資料庫。若 Python 來源路徑失效，先修復 `.venv`，再以 `start.bat --check` 檢查；本機目前的 Python 3.11.9 來源位於 `.deps/python-runtime/`，此目錄已是執行相依，不能當成臨時測試檔刪除。

只有全新資料庫需要明確執行以下初始化；目前 Company 不需重新執行：

```powershell
.\start.bat --init-db
```

初始化遇到舊版實體表會拒絕執行，不會覆寫既有資料。

### Go 編譯入口與更新方式

網站執行檔由 `./backend/cmd/erp` 套件編譯，入口是 [main.go](backend/cmd/erp/main.go)。`go build` 會一起編譯此套件引用的 `backend/internal/`、`backend/rpc/` 與 `database/` 等相依套件；輸出檔名不代表原始碼入口。請在專案根目錄指定套件建置，不要只編譯單一 `main.go`。

| 用途 | 編譯指令 | 啟動使用的檔案 |
| --- | --- | --- |
| Windows 網站 | `go build -trimpath -o bin/erp-site.exe ./backend/cmd/erp` | `start.bat` 使用 `bin/erp-site.exe` |
| Linux／systemd 網站 | `go build -trimpath -o bin/erp-site ./backend/cmd/erp` | `start.sh` 使用 `bin/erp-site`；須在目標平台建置或設定相符的交叉編譯環境 |
| Alpine 容器網站 | `docker compose build erp_service` | Dockerfile 在建置階段編譯 Linux 執行檔，再放入網站映像 |

`database/queries.go` 透過 `go:embed` 內嵌 `queries.json` 與 `normalized_queries.json`。修改這兩份 SQL 查詢目錄後，必須重新編譯 Go、替換執行檔並重啟服務；只修改 JSON 或只重啟舊執行檔都不會更新內嵌查詢。Python 與 Go 查詢契約有一起變更時，應在同一次更新中套用。

| 修改內容 | 套用方式 |
| --- | --- |
| Go 原始碼、內嵌 SQL 查詢目錄 | 重新編譯、替換執行檔並重啟；容器須重新建置映像並更新容器 |
| Python 業務程式 | 本機／systemd 重啟服務，讓 Go 重新啟動 Python；容器內原始碼來自映像，須重新建置並更新容器 |
| HTML、CSS、JavaScript | 本機更新靜態檔案後重新載入瀏覽器，必要時清除快取；容器內資源來自映像時須重新建置並更新容器 |
| `.env` | 更新設定後重啟服務；單獨調整執行期掛載的 `.env` 不需要重新編譯 Go |
| `database/*.sql` 建表／種子腳本 | 由維護人員確認後明確執行；修改檔案或編譯不會自動套用 DDL 與種子資料 |

網站仍在執行時，可先產生待替換檔案，避免直接覆寫使用中的執行檔：

```powershell
go build -trimpath -o bin/erp-site-next.exe ./backend/cmd/erp
```

編譯成功後，於維護時段停止原服務、保留原執行檔備份，將 `bin/erp-site-next.exe` 改為 `bin/erp-site.exe`，再沿用原本參數啟動。重啟後檢查 `/api/health` 並重新登入。`start.bat` 固定使用 `bin/erp-site.exe`，不會自動選用其他編譯產物；`.codex-tmp/` 已排除於 Git 與 Docker 建置內容。

協作時若要執行 `go build`，應事先提醒 Phoenix，完成後說明編譯入口、輸出路徑，以及是否已替換執行檔或重啟；編譯成功不代表已部署。

## 頁面與使用流程

| 頁面 | 使用方式 |
| --- | --- |
| `/`、`/index.html` | 公開企業官網 |
| `/employee-login.html` | 員工登入，選擇上班打卡或僅進入系統 |
| `/home.html` | 員工工作台、出勤狀態與常用入口 |
| `/sales.html` | 日報、公告及商品維護頁籤；清單／明細共用 RecordEditor，日報依部門據點授權、作者／資訊部可作廢；商品／分類員工寫入限營運部、資訊部 |
| `/crm.html` | 員工新增與查閱諮詢；資訊部可更正、作者／資訊部可作廢，聯繫由電話／郵件另行處理 |
| `/exam.html` | 學科刷題、模擬考、未完成題組續作、錯題本、術科申論與 SOP 文件查閱 |
| `/workflow.html` | SD 參數讀取、Go 與 Python 3.11 瀏覽器 Playground、SQL Playground（`pl4`）、IP／遮罩計算（`pl5`）、穿越冒險 RPG（`pl6`） |
| `/game.html` | 五個影音平台、影片標題、原站連結、YouTube 縮圖下載，以及俄羅斯方塊、小精靈與星際戰機 |
| `/staff.html` | 員工組織、明細、部門、打卡與待審佇列管理（作廢資料永久刪除／封存） |
| `/mis.html` | 官網設定、公告維護、商品完整管理、資料查閱與教育訓練管理、冒險世界劇本設計與版本發布 |

員工先以在職員工編號登入，再進入工作台；管理功能還需通過 MIS 帳密驗證。HTML 頁面可被載入，資料讀取與寫入權限由各 API 在後端驗證。

上下班打卡依序交替，系統以 SQL Server 時間換算台灣工作日，並透過交易控制避免重複打卡。營運日報可由管理員要求補件、核准或退回，員工可查閱個人紀錄並回覆。

員工管理採組織架構、員工清單與員工明細三區介面，提供搜尋與停用員工篩選。員工照片支援 JPEG、PNG 與 WebP，單張上限為 5 MiB。

工作面板可由側邊導覽及員工工作台的快捷入口開啟。包含 [Python Playground](page/docs/python-playground.md) 與 [Go Playground](page/docs/golang-playground.md)。兩者在瀏覽器執行，套件安裝／快取不會修改後端環境；Go WASM 為附屬程式，來源檔是 `page/tools/go-playground/playground_js_wasm.go`，與網站入口 `backend/cmd/erp/main.go` 分開建置。

SQL Playground 位於第四分頁（`pl4`），使用固定的 `database/Playground.db`，提供編輯器、物件總管、結果表格及命令列。提供資料列 CRUD 範本，支援 SQLite 資料表、索引、檢視表、觸發程序、虛擬資料表、PRAGMA 與 VACUUM；採原生交易，禁止刪除資料庫及任意外部檔案存取；所有員工共用練習資料。詳見 [SQL Playground](page/docs/sql-playground.md)。穿越冒險入口為第六分頁（`pl6`），與其他工作面板共用分頁切換控制器。

`/game.html` 另有 `teris`、`pacman`、`fight` 三個遊戲分頁，由 `game.js` 依首次切入載入對應模組，切走時暫停遊戲。俄羅斯方塊提供接下來五個方塊預覽與儲存／交換；小精靈提供方向鍵／WASD 與觸控移動；星際戰機提供移動、射擊、五種武器與技能。操作鍵與檔案位置見 [前端版面與主題維護](page/docs/frontend-layout.md)。

### 多平台宣導影音

影音模組比照工作面板依分頁延後載入：`game.js` 負責分頁協調，五個平台模組位於 `page/static/js/media/`，共用請求與播放器生命週期集中在 `game/media/player.js`；YouTube 縮圖工具位於 `game/media/youtube_thumbnail.js`，隨 YouTube 分頁載入。每個平台只初始化一次，切換時卸載舊播放器。

在 `/game.html` 頂部分頁選擇平台，貼上對應網址並按「轉換並播放」。後端先驗證平台、網域與影片識別碼，再取得來源提供的標題並產生嵌入網址。

| 平台 | 可解析的影片格式 | 僅提供原站連結的格式 |
| --- | --- | --- |
| YouTube | 一般影片、直播、Shorts、分享短網址與嵌入網址 | 禁止嵌入的影片可改由「YouTube 開啟」觀看 |
| BiliBili | BV／av 影片與嵌入網址，保留 `p` 分集 | `b23.tv` 分享短網址、直播 |
| ニコニコ | 一般影片、`nico.ms` 影片短網址與嵌入網址 | 直播 |
| Douyin | 一般影片、`modal_id` 網址、分享影片與嵌入網址 | `v.douyin.com` 分享短網址、直播 |
| TikTok | 一般影片、分享影片與播放器／嵌入網址 | 分享短網址、直播 |

YouTube 使用 `/api/youtube/resolve` 與 oEmbed 取得影片資訊，前端設有 15 秒逾時。其他四個平台共用 `/api/media/resolve`，由 `backend/src/erp/media.py` 讀取固定來源的 API、XML 或嵌入頁面，前端設有 15 秒逾時。TikTok 優先讀取符合目前影片 ID 的說明，缺少資料時再嘗試 oEmbed，避免將其他影片或頁面標題當成影片標題。

兩個解析 API 都需要員工工作階段與 CSRF Token。各平台最近成功載入的網址分別保存在目前瀏覽器的 `localStorage`，不寫入 SQL Server。YouTube 進入頁面時會載入上次網址或預設影片；其他平台先還原輸入值，首次切換到該分頁時才嘗試載入既有紀錄。

僅提供原站連結時，不建立嵌入播放器，也不以影片 ID 代替標題。來源未填寫標題、無法取得標題與來源服務失敗會分別回報；成功取得標題仍可能因來源的登入、地區或嵌入限制而無法播放，可使用原站連結觀看。

### YouTube 縮圖

縮圖工具與播放器使用各自的輸入表單：

1. 貼上影片網址或 11 碼影片 ID，按「取得縮圖」。
2. 工具直接從 YouTube 圖片來源 `i.ytimg.com` 載入圖片，檢查實際尺寸並排除無效或逾時的縮圖。
3. 從可用的 HD（1280 × 720）、SD（640 × 480）、HQ（480 × 360）、MQ（320 × 180）尺寸中選擇下載；並非每部影片都有所有尺寸。
4. 瀏覽器無法直接下載時，介面會提供「開啟縮圖」連結，開啟後可另存圖片。

縮圖最近查詢最多保留 8 筆影片 ID，儲存在目前瀏覽器的 `localStorage`，可點選重新查詢或清除紀錄，不寫入 SQL Server。也可使用 `/game.html?url=影片網址或ID` 預填並啟動縮圖查詢；此參數只控制縮圖工具。

`game.html` 提供多平台影音與 YouTube 縮圖工具。SOP 閱讀入口位於 `exam.html` 的「SOP 文件」分頁，可搜尋文件、篩選分類及切換章節；只顯示已啟用文件，來源文件管理與同步仍位於 MIS。

### 員工穿越冒險與休閒 RPG

在 `/workflow.html` 點擊「冒險」第六分頁（`pl6`）。存檔選擇區沿用工作面板版型；進入存檔後採題庫維護與員工管理共用的側欄、主區、明細工作區，左側顯示角色與相關資訊，右上操作場景、右下顯示歷程。共用 `style.css` 的按鈕、表單、深淺色與響應式配置，建立角色使用原生對話框；MIS 流程畫布保留專用樣式。沿用員工登入，每個世界提供三個獨立存檔欄位，支援已發布特長、場景移動、對話、背包、裝備、生活活動與簡單回合制戰鬥。示範主線提供付費通行、取得介紹信及探索替代山徑三種解法。

行動由伺服器依當前存檔與不可變劇本驗證，前端不能指定成本或任意流程出口。同一請求重送會回傳原結果，修訂衝突會要求載入最新狀態。世界／NPC 不共享其他玩家進度，遊戲結果不回寫員工主檔。

MIS「冒險世界」提供草稿、員工映射、型別化資源表單、節點連線、驗證、單步試跑與發布。進階作者操作、通用事件排程與完整瀏覽器驗收仍列於 `agents/RPG.md`，不視為整份規劃已完成。

編輯器與其他 MIS 分頁共用啟用／隱藏模式，進入「冒險世界」才初始化。畫布、節點及連線保留專用 CSS，工具列、導覽、表單、表格與試跑視窗沿用 `style.css` 共用樣式，支援全域深淺色與手機版；窄螢幕保留資源導覽與屬性編輯區。試跑使用原生對話框，可按 Esc 關閉，測試狀態不寫入正式存檔。

發布時先儲存尚未儲存的變更，再以目前草稿修訂號請求發布。後端在交易內鎖定草稿、確認修訂號、取得員工角色快照並驗證劇本，建立不可變版本後更新世界目前版本。既有存檔繼續使用原版本，新存檔使用目前發布版本。

存檔與版本的內部識別維持 UUID，畫面另顯示由資料列 Id 產生的穩定流水號，例如 `SAVE_000004`、`V000002`。API 的 `save_no`、`version_no` 保留內部識別，`save_display_no`、`version_display_no` 供介面呈現；顯示編號不取代資料關聯，也不會重寫既有識別。冒險存檔清單及歷程輸出日期時會明確轉成 ISO 字串，並保留空值。

`database/AdventureTables.sql` 與全新安裝的 `CreateTables.sql` 同步定義五張 RPG 表。RPG 一般欄位使用 NOT NULL，文字預設為 SPACE(0)；版本主檔 `VersionNo` 與存檔主檔 `SaveNo` 預設產生帶前綴的 UUID，關聯欄位仍由寫入端指定。必要編號與 JSON 另由後端檢查。兩份腳本另以欄位存在檢查加入 `SaveDisplayNo`／`VersionDisplayNo` 持久化計算欄位，依 Id 顯示流水號，超過六碼不截斷。

既有資料庫若要收緊欄位，可先預覽 `database/HardenAdventureColumns.sql`；預設 `@Apply = 0`，含 NULL 的資料不會被腳本自行填值。示範內容位於 `database/SeedAdventure.sql`，新建版本使用 UUID，重跑時沿用既有版本識別，在交易內補齊缺少資料，保留玩家存檔與既有世界版本關聯。這些 SQL 只供人工選擇執行，不由一般啟動自動套用。

## 影音解析 API

以下請求皆使用 JSON，並帶入員工工作階段 Cookie 與 `X-CSRF-Token` 標頭：

| 路徑 | 請求內容 | 成功回應 |
| --- | --- | --- |
| `POST /api/youtube/resolve` | `{"url":"YouTube 影片網址"}` | `data` 包含 `video_id`、`title`、`watch_url`、`embed_url` |
| `POST /api/media/resolve` | `{"platform":"bilibili","url":"對應平台影片網址"}` | `data` 包含 `platform`、`video_id`、`title`、`title_status`、`watch_url`、`embed_url` |

`platform` 支援 `bilibili`、`niconico`、`douyin`、`tiktok`。`title_status` 為 `available`（已取得標題）、`empty`（來源未填寫標題）或 `unavailable`（僅提供原站連結，此時 `embed_url` 為空字串）。無效輸入回傳 HTTP 400；來源資訊取得失敗回傳 HTTP 503 與 `EXTERNAL_SERVICE_UNAVAILABLE`。

## 文件與題庫同步

來源文件由既有 `data/exam/` 及 MIS 上傳目錄 `data/raw/sop/` 共同提供。管理員可上傳 DOC、DOCX、XLS、XLSX、PDF，單檔上限 4 MiB；上傳只保存原檔，仍須另按同步才解析及建立草稿。上傳來源的 DOC 快取在 `data/processed/sop/`，詳見 [SOP 上傳](backend/docs/sop-upload.md)。支援 DOCX、舊版 DOC、Excel（含 XLSX、XLS）與 PDF；舊版 DOC 轉換結果快取在 `data/exam/.converted/`，保留原始文件。

| 文件類型 | 額外需求 |
| --- | --- |
| DOCX、Excel、可擷取文字的 PDF | 安裝 `requirements.txt` 中的套件 |
| 舊版 DOC | 優先使用 LibreOffice；Windows 本機可使用已安裝的 Microsoft Word COM 作為備援 |
| 掃描型 PDF | Tesseract OCR 與 `chi_tra`、`eng` 語言資料，搭配 PyMuPDF、Pillow、pytesseract |

Tesseract 可透過 PATH 或 `C:\Program Files\Tesseract-OCR\tesseract.exe` 尋找；LibreOffice 可透過 PATH 或 `C:\Program Files\LibreOffice\program\soffice.exe` 尋找。

解析文件並顯示摘要，不寫入資料庫；遇到舊版 DOC 時仍可能產生轉檔快取：

```powershell
.\.venv\Scripts\python.exe -m backend.src.erp.doc
```

將 SOP 同步至 SQL Server：

```powershell
.\start.bat --sync-docs
```

MIS 的來源同步功能會同步 SOP 與題庫草稿，並回報解析警告及失敗來源。管理員確認草稿後再發布題目，也可維護科目、章節、題目狀態與批次設定。題庫清單提供科目、章節、狀態及搜尋交集篩選，先選科目才載入章節。Id 與 QuestionNo 只供內部使用，畫面不顯示；QuestionNo 沿用三張作答相關表與快照的關聯，新增不再強制與實體 Id 相同。QuestionNo 由唯一索引與資料庫觸發程序保護，建立後不得修改；刪題保留原列，新增只從包含軟刪除題目的最大題號往後編，不補號或重用。建表與歷史修復腳本已同步，舊重編入口已停用。2026-11-14 已依歷史快照還原 Company 的 178 個遺失 QuestionNo，並補回三張作答表外鍵，未改寫既有作答內容。詳見 [題庫維護](backend/docs/question-bank.md)。

## 建置與靜態檢查

依 Phoenix 指示，專案不保留 Go、Python 或前端自動測試程式，Jenkins 執行靜態檢查、映像建置與網站容器更新。正式資料庫存取集中於 `database/data.go` 及同套件執行期檔案；測試斷言與模擬資料庫不併入正式程式。

在專案根目錄檢查 Go 與相依套件：

```powershell
go vet ./...
go build ./...
.\.venv\Scripts\python.exe -m pip check
docker compose config --quiet
```

前端採瀏覽器原生 ES Modules，網站及容器建置不依賴 Node.js。發布前應以實際頁面確認登入、題庫、影音與工作面板操作；編譯及靜態檢查通過不代表正式環境流程已驗收。手動打卡工具保留，操作方式見其 [操作文件](backend/tools/manual-attendance/Readme.md)。

## 權限與資料保護

- 員工與 MIS 使用各自的工作階段 Cookie，包含 HttpOnly、SameSite=Strict 與 8 小時有效期限。
- 受保護的資料異動 API 驗證登入身分與 CSRF Token，登入失敗也有次數限制。
- 工作階段存放在 Python 程序記憶體中，重新啟動後需重新登入。
- 後端驗證輸入、限制資料表與欄位存取，管理端資料表查閱會遮罩敏感欄位。
- 網頁與靜態資源採允許路徑及目錄邊界檢查，`.env` 與後端原始碼不透過網站提供下載。
- 多平台影音解析限制允許的網域、網址格式與固定查詢端點，拒絕含帳密或指定連接埠的輸入；`media.py` 禁止跟隨重新導向，單次回應上限為 2 MiB，並限制來源請求時間。
- 目前 SQL Server 連線字串使用 `Encrypt=no;TrustServerCertificate=yes`；網站 TLS 與資料庫加密需依部署需求另行設定。

## 常見問題

| 狀況 | 檢查方式 |
| --- | --- |
| 找不到 `.venv` 或缺少套件 | 重新執行本機環境安裝命令；確認從專案根目錄啟動 |
| 啟動失敗或容器反覆重新啟動 | 查看 `docker compose logs --tail 100 erp_service`，確認 Go 執行檔、Python 3.11、`.env` 與資料庫連線 |
| 網站開啟但 API 回應 503 | 使用 `/api/health` 檢查 SQL Server；確認執行環境可連線到設定的資料庫位址與連接埠 |
| 冒險發布顯示「發布版本未回傳流水號」 | 確認執行中的 Go 已重新編譯並內嵌最新 `database/queries.json`；發布 INSERT 必須包含 `OUTPUT inserted.Id`。停止舊服務、替換正確執行檔並重啟；容器須重新建置映像並更新容器。此錯誤分支會回復交易，不更新世界版本 |
| 日誌只有 `Python API 未預期錯誤：TypeError` | 此紀錄僅包含錯誤類別，不能單憑該行判定原因；先確認觸發的 API 與畫面訊息。冒險日期輸出及發布回傳 Id 仍須核對實際執行的 Python 與 Go 是否同步更新 |
| 80 埠已被占用 | 本機改用 8080；容器部署則檢查主機既有服務與 Compose 的連接埠設定 |
| SOP 清單沒有來源文件 | 在 MIS 上傳至設定目錄後按同步，或確認 data/exam 中的既有來源；上傳成功不等於已匯入 |
| 掃描 PDF 或舊版 DOC 無法解析 | 確認 Tesseract 語言資料或文件轉檔工具已安裝且可被程式找到 |
| 影音無法取得標題或回傳 503 | 確認員工登入、平台與網址是否相符，以及伺服器至來源平台的網路連線；來源拒絕存取時可稍後重試 |
| 影片有標題但無法播放，或只顯示原站連結 | 使用各平台的原站連結；短網址可改貼完整影片網址，並確認來源的登入、地區與嵌入限制 |
| Playground 無法載入 | 依 Python／Go Playground 文件確認瀏覽器執行環境與 WASM 資源 |
| SQL Playground 無法執行 | 確認員工登入、Python 模組及 database 可寫入；容器沿用既有 database 目錄掛載，不需連接 Company 執行練習 SQL |
| YouTube 縮圖沒有部分尺寸或無法下載 | 僅顯示實際可用尺寸；確認可連線至 `i.ytimg.com`，直接下載失敗時使用「開啟縮圖」另存圖片 |
| 修改程式或 `.env` 後容器仍使用舊設定 | 程式與靜態資源須重新建置映像並更新容器；僅更新掛載的 `.env` 時重啟網站容器即可 |

特別感謝 Codex、ChatGPT 與 Grok 在開發過程中提供協助。

## 開發與驗證範圍

修改 `.proto` 後，安裝 `requirements-dev.txt`、`protoc-gen-go@v1.36.5` 與 `protoc-gen-go-grpc@v1.5.1`，將 Go 工具目錄加入 PATH，再執行 `python backend/tools/generate_rpc.py`，同步提交兩種語言的產生檔。資料庫建表及 SQL 查詢目錄直接維護於 database/；本專案不再附帶資料庫搬移或演練工具。

正式資料庫存取及部署方式見 [Go 後端設計](backend/docs/go-backend.md)；自動測試程式已移除，歷史施作與驗證紀錄保留於 [history.md](agents/history.md)。

## 2026-12-16 功能補充

- 官網諮詢表單接上 [CRM](backend/docs/crm.md)，包含後端驗證、基本限流、UUID4 與交易防重，僅接收及檢視，聯繫由人員另行處理。依 2026-12-16 既有紀錄，Company 當時已套用 database/CustomerInquiryTables.sql，本次未重新查驗；其他環境仍須先建表，再發布重新編譯的 Go、Python 及前端，一般啟動不自動建表。
- 冒險破關後可按「清除此存檔，釋放槽位」，確認後永久刪除該槽的角色、進度及全部行動歷史，還原空槽再建角；未破關存檔不可清除。清除使用交易及修訂檢查，新建存檔改用全新識別碼，避免舊請求影響新角色。
- MIS 提供 [SOP 上傳](backend/docs/sop-upload.md)，預設 data/raw/sop、DOC／DOCX／XLS／XLSX／PDF、4 MiB；詳細設定集中 backend/src/erp/input.py，之後由管理員手動同步匯入。
- SQLite Playground 使用獨立練習檔，不修改主要 SQL Server 連線；容器直接將既有 ./database 掛載至 /app/database，保留 Playground.db 與交易日誌；不新增資料夾、連結、volume 或外部連接埠。

2026-12-16 後續已於 Company 補齊兩張 CRM 表，資料筆數均為 0，沒有建立測試客戶。保留現有前端、後端出四位驗證碼與前端繪圖契約；尚未啟動網站、執行正式同步或部署 OMV，瀏覽器端到端與真實 SQL Server 業務寫入仍待驗收。

## IP／遮罩計算與 CRM

工作面板第五分頁 `pl5` 由 `ipmask.js` 在瀏覽器計算 IPv4、CIDR／點分遮罩、網路位址、主機範圍、廣播及位元表示；可按子網路數或主機數切割、搜尋及複製表格，最多列出 1,024 個子網路。F2 開啟範例，不呼叫後端 API 或修改網路設定。

官網諮詢由 `index/contact-form.js` 與 `index/captcha.js` 提交 CRM，電話、郵件、聯繫時段、區域、需求及同意欄位由後端驗證。request_id 與受理編號各自使用 UUID4，重送保留原請求。CRM 提供員工建檔、資訊部更正及作者／資訊部作廢，不提供指派、處理狀態更新或自動寄信。詳見 [CRM 介面](page/docs/crm.md) 與 [CRM 後端](backend/docs/crm.md)。

## 文件索引與本次核對

| 範圍 | 文件 |
| --- | --- |
| 前端架構 | [版面與主題](page/docs/frontend-layout.md)、[CRM](page/docs/crm.md) |
| 工作面板 | [Go](page/docs/golang-playground.md)、[Python](page/docs/python-playground.md)、[SQLite](page/docs/sql-playground.md) |
| 後端業務 | [Go／gRPC](backend/docs/go-backend.md)、[CRM](backend/docs/crm.md)、[營運／公告／商品](backend/docs/sales-catalog.md)、[題庫與附圖](backend/docs/question-bank.md)、[SOP 上傳](backend/docs/sop-upload.md) |
| 部署與檔案 | [Jenkins／OMV](backend/docs/jenkins-omv.md)、[systemd 替代方案](backend/docs/omv-systemd.md)、[檔案盤點歷史與現況](backend/docs/project-cleanup.md) |

2026-12-17 的文件更新曾依工作區核對文件、路徑、頁面／API 契約及 Compose 正規化結果；未啟動服務、連線資料庫、修改練習資料、建置映像或操作 OMV。歷史驗證保留原日期，不代表本次重新驗收。


## 2026-12-18 營運維護介面

營運日報、查閱諮詢改用清單與明細雙區 CRUD；一般員工可依授權新增及查閱，日報／諮詢由資訊部更正、作者／資訊部作廢，後端逐次檢查員工部門與 CSRF。日報保留個人歷程與補件回覆，更正後重新送審。公告、商品分類與商品也使用雙區維護；官網分別顯示公告目錄／內文及可依分類篩選的商品圖片、說明與單價。

公告／商品主檔與作廢／封存狀態表分別位於 `database/CreateTables.sql` 後段的對應區段，既有資料庫須經維運審閱後明確執行；一般啟動不補建。更新查詢目錄後須重新編譯 Go，並同步 Python 與前端。商品圖存於既有持久化目錄 `data/product-images`。操作、API、資料表及驗證界線見 [營運與商品維護](backend/docs/sales-catalog.md)、[CRM 操作](page/docs/crm.md)。


2026-12-18 補充：日報／諮詢／公告／商品改為 HTML 靜態框架與 template，ES6 類別按資料存取、畫面更新、表單及事件職責分工，不以 innerHTML 生成介面。單號及主檔編號固定 readonly，後端不更新編號欄位。公告、分類與商品依 3NF 各自維護，商品只保存分類編號外鍵；新表欄位與具名約束依 DATABASE.md 核對，函數相依與部署界線詳見營運維護文件。

## 2026-12-18 核對與發布界線

2026-12-18 的實作包含作廢／封存、部門據點授權、MIS 公告及商品管理、staff 待審佇列搬移與更名，以及官網統計和固定工具。這些是既有工作區變更，本輪文件更新未改寫原始碼或圖片。員工及管理員 API 各自驗證工作階段與 CSRF，正式 SQL、部署與正式資料永久處置未執行。公告／商品是否公開由發布勾選與分類啟用狀態共同決定，官網不輸出內部備註。

Jenkins 建置後使用新映像內的 Python，於不掛載資料、不連網的暫時容器內比對 Compose 與既有掛載 JSON；不再固定假設 `/app/data` 是 bind。首次新增的 product_images 掛載可建立，但不得切換既有資料來源。這項檢查不會替代資料備份、SQL 結構核對或正式功能驗收。

先前 Jenkins Shell／內嵌 Python 語法與隔離掛載案例屬既有驗證紀錄；本輪僅核對文件、目前模組／靜態引用與修改範圍，未重新執行那些案例、更新 OMV、開啟資料庫或建置映像。詳細流程與限制見 [Jenkins／OMV](backend/docs/jenkins-omv.md)。

前端更新須將 HTML 範本與同版本 JavaScript 子目錄一起發布；只更新入口檔會遺漏動態 import 的功能。Go Worker 搬至 `static/js/workflow/canvas/` 後，從 `../../../golang-runtime/` 取得本機 WASM；Python Worker 仍從固定版本 CDN 載入 Pyodide。Dockerfile 的 `COPY page/ ./page/` 已包含這些子目錄，實際 OMV 更新仍需建置及替換網站容器。


作廢後內容鎖定；管理員在 staff 待審佇列確認永久刪除或封存，兩者不可逆。新增 OperationStates、AnnouncementStates、InquiryStates 一對一狀態表，遵循 DATABASE.md／3NF；既有 Company 須先審閱並明確執行 CreateTables.sql 末端新增區段，並重新編譯 Go 的查詢目錄。一般啟動不自動建表或回填舊作者。

官網主視覺改為成員、部門、公開公告及商品數量，每 15 秒與重獲焦點更新；public-header 內新增與 public-nav 同層的右下角 Top／快捷選單。新模組放在同名頁面資料夾，沒有使用 HTML 字串解析 API。

## 目前維護入口與發布核對（2026-12-19）

日報依部門據點授權，而非一律只顯示個人資料：管理部／財務部／人事部使用 MANOR、SALON；營運部／製造部／研發部使用 CRAFT、MINE；資訊部使用全部據點。同一據點範圍內可查閱他人日報，補件回覆仍限原作者。全員可新增公告，既有公告由 MIS 管理員編輯；商品／分類員工寫入限營運部與資訊部，員工端不提供永久刪除。

日報、公告與諮詢共用 `backend/src/erp/lifecycle.py` 的作廢／封存流程。新公告與內部諮詢記錄員工作者；匿名與舊資料不推定作者。作廢保留內容並鎖定更正／回覆／審核，管理員在員工管理的待審佇列確認永久刪除或封存。狀態表 OperationStates、AnnouncementStates、InquiryStates 須由維運審閱後明確建立，單純重建映像不會補建；詳細契約見 [營運與作廢審核](backend/docs/sales-catalog.md)。

官網固定工具由 `index/quick-menu.js` 控制；桌面 981px 以上使用 `static/png/character-sprite.png` 作為立繪背景，頁尾使用 public-footer.png。原 character.png 與 public-footer.jpg 仍在目錄中，不因新增素材就視為可刪除。

本輪只修改 Readme.md 與 backend/docs、page/docs 的 Markdown；Jenkinsfile、設定、程式、圖片及歷史紀錄保留原狀。驗證限本機文件／靜態引用與修改範圍，沒有執行業務 API、資料庫 SQL、瀏覽器驗收或遠端部署。
