# OMV 上以 systemd 執行網站

核對日期：2026-12-19。

此文件保留為主機直接執行的替代方案。2026-11-03 起主要部署改為 Alpine Linux 容器與 Cloudflare Tunnel，請見 [Jenkins 與 OMV 容器部署](jenkins-omv.md)；兩種方案不可同時占用 8080。

部署目標為 OMV 主機 `10.10.0.4`，網站由主機上的 Go 提供，Python 3.11 由 Go 以 gRPC 管理，連線至同一主機 Docker 容器對外發布的 MSSQL `10.10.0.4:1433`。systemd 範本設定只監聽 `127.0.0.1:8080`，由 HTTPS 反向代理提供瀏覽器入口。若直接由 Go 提供 HTTPS，請設定 `WEB_HOST`、`ERP_TLS_CERT` 與 `ERP_TLS_KEY`，並確認憑證對應實際網域。目前只有 Go 直接收到 TLS 請求才設定 Secure Cookie；代理以 HTTP 轉送時，即使設定 `ERP_TLS_PROXY=1` 也不會自動加入 Secure。`start.sh` 傳入 `--allow-lan-http`，但 HTTP 層來源檢查目前已註解停用；代理至網站之間的來源隔離仍須由監聽位址、網路與防火牆實際設定，詳見 [Go 後端設計](go-backend.md)。

以下為在 OMV 上手動執行的部署步驟，範例專案路徑為 `/opt/erp_site`。若使用 OMV 資料磁碟的實際路徑，請一併調整所有命令，以及服務範本中的 `RequiresMountsFor`、`WorkingDirectory` 和 `ExecStart`。

## 1. 準備 Linux 執行環境

需要 Go 1.23+ 與 Python 3.11。請先依主機版本安裝這兩種執行環境；系統預設 Python 若不是 3.11，不可直接代用。先確認 OMV 上的 Python 版本，再安裝 Debian 套件：

```bash
go version
python3.11 --version
sudo apt-get update
sudo apt-get install python3.11 python3.11-venv
```

SQL Server 使用 Go 驅動，不需要 Python SQL 驅動或 ODBC。若套件庫沒有 Python 3.11，需先準備相容的 3.11 安裝。

將專案放到 `/opt/erp_site`，另外安全地準備原有 `.env`。Windows 的 `.venv` 與 `.deps` 不可複製到 OMV，請在 Linux 建立新的虛擬環境；正式服務不使用 `.deps`。

```bash
sudo useradd --system --user-group --create-home --home-dir /var/lib/erp-site --shell /usr/sbin/nologin erp-site
sudo chown -R erp-site:erp-site /opt/erp_site
sudo chmod 600 /opt/erp_site/.env
cd /opt/erp_site
sudo -u erp-site python3.11 -m venv .venv
sudo -u erp-site .venv/bin/python -m pip install -r requirements.txt
sudo -u erp-site .venv/bin/python -m pip check
sudo -u erp-site go mod download
sudo -u erp-site go build -trimpath -o bin/erp-site ./backend/cmd/erp
```

`useradd` 僅在首次建立服務帳號時執行。服務帳號需要專案目錄的讀取與穿越權限，以及 `page/static/staff/`、`data/exam/`、`data/raw/sop/`、`data/processed/sop/`、`data/product-images/` 與 `database/` 的寫入權限，供照片、題目附圖、SOP 原檔／快取及 Playground.db 相鄰日誌使用。若專案位於 OMV 共用資料夾，需一併確認上層目錄的權限與 ACL。

需要舊版 DOC 轉檔或掃描文件 OCR 時，再安裝對應工具：

```bash
sudo apt-get install libreoffice-writer tesseract-ocr tesseract-ocr-chi-tra tesseract-ocr-eng
```

## 2. 確認資料庫設定

在 OMV 上的專案 `.env` 確認以下兩個欄位，其餘資料庫名稱、帳號、密碼與 MIS 管理員帳密沿用實際設定：

```dotenv
DatabaseIP=10.10.0.4
DatabasePort=1433
```

`.env` 是由 Go 直接解析的設定檔，請勿用 `source .env` 載入。systemd 的 `EnvironmentFile` 也不能取代此檔案。MSSQL 容器必須已將 TCP 1433 發布到主機 `10.10.0.4`，且資料庫帳號具備應用資料存取所需權限；只有明確的新庫初始化或經核准的結構維護才需要 DDL 權限；本專案不提供一般啟動隱含搬移。

先進行不連線資料庫的環境檢查：

```bash
sudo -u erp-site /bin/bash /opt/erp_site/start.sh --check
```

`--check` 檢查 Python 3.11 與套件匯入，不驗證帳密、資料庫連線或連接埠是否可用。腳本不會自行安裝套件、修改 `.env` 或控制 MSSQL 容器。

## 3. 安裝與啟動 systemd 服務

確認 `backend/deploy/erp-site.service` 中的路徑與服務帳號符合實際環境後執行：

```bash
sudo install -m 644 /opt/erp_site/backend/deploy/erp-site.service /etc/systemd/system/erp-site.service
sudo systemd-analyze verify /etc/systemd/system/erp-site.service
sudo systemctl daemon-reload
sudo systemctl enable --now erp-site.service
sudo systemctl status erp-site.service --no-pager
sudo journalctl -u erp-site.service -n 100 --no-pager
```

服務啟動時辨識資料庫結構，不執行 DDL；Go 會執行可重入的 SeedEmployees.sql 與 SeedOperationCategories.sql，只補必要初始資料，不覆寫人工維護結果，也不讀取 CSV。--sync-docs 模式不執行這兩份初始腳本。文件預設自動同步，可用 --skip-doc-sync 略過。全新資料庫先明確執行 `bash start.sh --init-db`；確認部署資料庫正確後再啟動。網站程式直接由 systemd 執行，SQL Server 仍由既有 Docker 容器提供。

服務會等網路上線並排在 Docker 服務之後啟動，但這不代表 MSSQL 已就緒。若資料庫版本辨識因 MSSQL 尚未就緒而失敗，systemd 會每 10 秒重試；其他啟動錯誤也會持續重試，需從 journal 檢查原因。`systemctl status` 顯示 active 僅代表程序已啟動，請繼續確認健康 API：

```bash
curl --fail --show-error http://127.0.0.1:8080/api/health
```

範本只監聽回送位址，瀏覽器入口須經 HTTPS 反向代理；不需要讓內網用戶直接連線 TCP 8080。若此埠已占用，可修改服務範本的 `WEB_PORT`，重新安裝範本後執行 `daemon-reload` 與 `restart`。

## 4. 維護

```bash
sudo systemctl restart erp-site.service
sudo systemctl stop erp-site.service
sudo journalctl -u erp-site.service -f
```

更新 Go 程式或內嵌 SQL 後須重新編譯，再重新啟動服務；更新 Python 程式或 `.env` 後也需重啟；相依套件更新時，先用服務帳號在 Linux venv 安裝 `requirements.txt` 並執行 `pip check`、`start.sh --check`。服務停止與主機關機由 systemd 傳遞訊號給 Go，再由 Go 停止 Python 工作程序，不需額外背景程序或 PID 檔案。

手動前景執行可使用 `bash start.sh`；可傳入既有後端參數，例如 `bash start.sh --port 8081 --skip-doc-sync`。命令列參數會覆寫監聽環境變數。`--skip-doc-sync` 僅略過文件同步，仍會辨識資料庫版本；不執行結構初始化。

Phoenix 已確認 OMV 目前使用 Docker；本文件只保留 systemd 替代方式，不表示已在主機啟用此範本。先前 SSH 主機指紋尚待核對的限制維持，本次未連線遠端。應用程式 .env 與 Jenkins SCM 憑證分別管理，不將帳密寫入文件或命令。

## 前端與題庫更新檢查

更新時須同步 `page/static/js/` 全部模組，包含 `game/`、`workflow/`、`mis/`、`exam/`、`index/`、`crm/` 與 `api/` 子目錄。自動測試已依指示移除；發布前以瀏覽器確認頁面操作。內嵌題庫新增查詢已調整，需先重新編譯 Go，再重啟服務；不執行題目重編腳本或重新初始化既有資料庫；缺少 QuestionNo／外鍵的既有資料須先完成 question-bank.md 所載的一次性還原。

SOP 查閱頁位於 `exam.html`；查閱使用既有員工 API。若目錄空白，先由 MIS 確認來源同步與文件啟用狀態，查閱頁不會自行啟動來源同步。更新後檢查科目／章節篩選及既有續作、申論、錯題本；真實資料庫的關聯驗收須在核准環境另外進行。

## 目前功能與本次核對

systemd 直接使用主機專案目錄，沒有 Compose 的掛載轉換。SQLite Playground 固定使用 `database/Playground.db`，服務帳號需能在 database/ 建立及更新 SQLite 日誌；此目錄同時保留 Go 啟動時讀取的種子 SQL，不能只部署一個空 SQLite 資料目錄。

SOP 上傳只保存原檔，管理員另行同步，見 [SOP 上傳](sop-upload.md)；CRM 表格結構需先由維運核對，見 [CRM](crm.md)。Python／Go Worker 在瀏覽器執行，SQL Playground 則在伺服器執行，不共用套件或權限設定。

目前 go.mod 最低為 Go 1.23.0；Dockerfile 指定 golang:1.27-alpine 是容器建置設定，不能據此替換 systemd 主機工具鏈或宣稱該映像已建置成功。本次只核對範本、腳本與文件，沒有執行本文件的安裝、權限或服務操作。

## 2026-12-18 營運與素材更新

新增公告、分類、商品的結構仍位於 CreateTables.sql，既有庫須經維運核對後明確套用；一般啟動不會補建。資訊部可更正日報及 CRM，作者或資訊部可作廢，使用員工身分與員工 CSRF；永久刪除／封存另由管理員工作階段與管理員 CSRF 驗證，不以 systemd 執行帳號代替應用權限。

商品圖片固定存 `data/product-images`，直接部署時服務帳號需有其寫入權限，並與 SOP、題圖及 SQLite 分別備份。靜態素材搬到 `page/static/png/`，更新需包含新版 HTML／CSS／JavaScript 與 PNG／JPG，不只替換樣式表。詳見 [營運維護](sales-catalog.md)。

本方案不使用 Compose 掛載檢查；主要 Jenkins 流程仍操作 OMV 上既有 Docker daemon。本次沒有變更 systemd 範本、安裝服務或連線主機。

靜態前端目前另以 `api/template-view.js` 配合各頁 HTML 範本；純 HTML／CSS／JavaScript 更新可同步配對檔案後重新載入瀏覽器，無須為此單獨重編 Go 或重啟 Python。更新時需保留模組子目錄，不可只部署根層 *.js；Go Worker 在 workflow/canvas/，以 ../../../golang-runtime/ 解析既有 WASM 目錄。若同次更新也包含後端或內嵌查詢，仍須照前述步驟重建及重啟。

## 目前作廢流程的更新相依

現行 Python 另需 backend/src/erp/lifecycle.py；Go 需重新編譯以內嵌新的狀態查詢。既有 Company 由維運明確審閱 CreateTables.sql 的 OperationStates、AnnouncementStates、InquiryStates 區段，一般啟動及 --check 不會建立或驗證這些結構。

靜態更新另包含 js/staff/review-queue.js、js/mis/catalog-maintenance.js、js/index/quick-menu.js，及 css/staff/review-queue.css、css/mis/adventure-editor.css。舊 css 根目錄冒險樣式已移除，應沿用目前 HTML／CSS 的實際引用，而非只複製舊檔名。本輪未安裝 systemd、重啟網站或執行上述資料庫維護。
