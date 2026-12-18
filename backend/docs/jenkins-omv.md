# Jenkins 與 OMV Alpine 容器部署

核對日期：2026-12-19。

## 架構

瀏覽器經 Cloudflare HTTPS → `cloudflare/cloudflared:2026.10.5` → `http://erp_service:8080` → Go／Python → 既有 MSSQL 容器。網站映像使用 `python:3.11-alpine3.22`，目前限定 Linux x86-64（`linux/amd64`）。Dockerfile 的 Go 階段目前指定 `golang:1.27-alpine`，go.mod 最低為 1.23.0；本次沒有拉取該標籤或驗證映像可建置。不需要 IIS，也不需在 OMV 主機安裝 Go 或 Python；掛載驗證使用新建映像內的 Python。

## Jenkins 自動更新設定

Phoenix 已確認網站 Docker 部署於 OMV `10.10.0.4`。流程為 GitHub 有新提交 → Go 靜態檢查 → 建置 Alpine 映像 → 更新既有 `erp_service` → 等待健康檢查。Jenkins agent 直接使用 OMV 的既有 Docker daemon，不透過 SSH。

1. 在 OMV 準備專用的 `linux-docker` agent，提供 Git、Docker CLI 及支援 `up --wait --wait-timeout` 的 Compose v2 或更新版本。不要將同標籤指派給其他 Docker 主機；Jenkins 帳號需可操作 daemon、讀取設定及寫入部署目錄。
2. Jenkins 安裝 Pipeline 與 Git 外掛，建立一個專用 Pipeline Job，Definition 選 `Pipeline script from SCM`，SCM 選 Git。不要同時建立多個正式部署 Job。
3. 以下資訊依本機 `origin` 與預設分支核對；無法確認的憑證 ID 留空，由管理員在 Jenkins 選取：

| Job 欄位 | 設定 |
| --- | --- |
| Repository URL | `https://github.com/x16472/erp_site.git` |
| Credentials ID | 留空；私有儲存庫需選取已建立的 Jenkins Git 憑證 |
| Branch Specifier | `*/main` |
| Script Path | `Jenkinsfile` |

4. 將本次修改提交並推送 GitHub 後，手動執行一次 Job，讓 Jenkins 載入參數與輪詢設定。首次參數未填妥時，流程會在部署檢查停止；再以 `Build with Parameters` 填入下表並執行。參數宣告保留上次填入值，供後續自動觸發使用。

| Pipeline 參數 | 初始值 | 用途 |
| --- | --- | --- |
| `OMV_DEPLOY_DIR` | 留空 | 既有 Compose 專案絕對路徑，內有 `.env`、`data/`、`database/`、`secrets/` |
| `OMV_COMPOSE_PROJECT` | 留空 | 既有 `ERP_Site` 的 Compose project 名稱，不能另外取新名稱 |

可在 OMV 本機查詢 project 與掛載來源，以下不顯示 `.env` 內容：

```bash
docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' ERP_Site
docker inspect --format '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' ERP_Site
docker inspect --format '{{range .Mounts}}{{println .Destination .Source .Name}}{{end}}' ERP_Site
```

`OMV_DEPLOY_DIR` 以實際 `.env`、`data/` 掛載來源為準。若 agent 本身在容器內，需掛載 Docker socket，並將部署目錄以 OMV 上相同的絕對路徑掛入 agent；不能只掛入 `/workspace` 或其他別名。這些設定由 Jenkins／OMV 管理員完成，本專案不另建 Jenkins 容器。

5. 初次手動執行成功後，Pipeline 約每五分鐘查詢 GitHub，只有 SCM 有新提交才觸發建置；不必設定 webhook 或將 Jenkins 對外公開。正式流程只接受 `main`；Multibranch Job 應另設 branch filter 只包含 `main`。
6. agent 需能下載官方 Go／Python 映像、Alpine 套件、Go modules、PyPI 套件及 MuPDF 原始碼。整體逾時 120 分鐘，同一 Job 不並行；Go／Python 工具在建置容器內執行，agent 不需安裝這兩者。

SCM 輪詢與 Git 憑證設定依 [Jenkins Pipeline 語法](https://www.jenkins.io/doc/book/pipeline/syntax/) 及 [Git 外掛文件](https://plugins.jenkins.io/git/)。GitHub 認證只放 Jenkins Credentials，不放網址、`.env` 或原始碼。

## 自動部署的範圍與紀錄

建置前核對 `ERP_Site` 的 project／service 標籤、部署 .env、database/ 可寫性與兩份必要種子 SQL。建置後將 Compose 正規化結果與容器既有掛載逐項比對型別、來源及讀寫模式，不再固定假設 data 或照片的來源名稱。既有持久化來源不符、缺少必要掛載或新版移除舊掛載時停止更新，不能建立空 volume 來繞過。建置期間若容器 ID 改變，也會停止部署。

映像標籤為 `erp-site:ci-<BUILD_NUMBER>-<完整 Git commit>`，在同一 OMV daemon 建置及執行，不推送 registry。Jenkins 保存 `image-tag.txt`、`image-id.txt` 與更新前的 `previous-image-id.txt`。不自動清除舊映像或快取；Jenkins 建置紀錄保留設定不會清除 Docker 資源。

每次更新前，在 `OMV_DEPLOY_DIR/.jenkins-deploy/<BUILD_NUMBER>-<commit>/` 保存該版 `docker-compose.yml`、僅含映像標籤的 `image.env` 與更新前映像 ID。目錄排除 Git 與 build context；既有 `.env`、`data/`、token 及照片 volume 不搬入工作區或映像。`--project-directory` 固定相對掛載來源，`--env-file` 只載入映像標籤，不把網站帳密當成 Compose 插值。

更新命令只指定 `erp_service`，使用 `--no-deps --no-build --pull never --wait --wait-timeout 300`。現有 cloudflared 與 MSSQL 不停止、重建或更新；不執行 `down`、`down -v`、`--remove-orphans` 或資料庫初始化。因此 GitHub 若修改 Tunnel 配置，仍須由維運另行套用。新版網站一般啟動仍依既有程式準備必要初始資料與背景同步文件。

網站在 300 秒內通過健康檢查後，才更新 `.jenkins-deploy/current-release.txt` 為成功發布目錄。等待行為見 [Docker Compose up 文件](https://docs.docker.com/reference/cli/docker/compose/up/)。失敗會使 Job 失敗，但不會自動切回舊版，新容器可能仍在執行或重新啟動；先檢查狀態，再使用舊映像／上一個成功發布目錄回復。重建會中斷服務片刻，記憶體工作階段失效，員工需重新登入。

Compose 保留既有 `mem_limit: 100m`、`cpus: 2`；若出現 OOM 或健康檢查失敗，由維運依實際用量判斷資源額度。自動測試程式及 Docker 測試目標仍依原指示不保留。

PyMuPDF 1.26.4 的 [PyPI 發行檔](https://pypi.org/project/pymupdf/1.26.4/#files) 未提供 musllinux wheel，因此 `python_build` 階段安裝編譯工具建立 wheel，最終映像不帶入編譯工具。未更動既有 Python 相依版本；不能將此配置視為已支援 ARM。

## OMV 部署準備

使用固定的專案目錄及 Compose project 名稱，避免 named volume 名稱因移動資料夾而改變。準備既有 `.env`，資料庫 IP／port 指向 OMV 上已發布的 MSSQL 埠；資料庫名稱、帳密與 MIS 管理員設定沿用實際值。網站容器的 localhost 不是 MSSQL 容器，Compose 也不會替 MSSQL 開埠或初始化資料庫。

在 OMV 的專案根目錄準備 `data/`、`database/` 與 `secrets/`。database/ 的 bind mount 設定 `create_host_path: false`，不會自動建立空來源；須包含啟動所需種子 SQL，並可保存 Playground.db 及其 SQLite 日誌。將 Cloudflare remotely-managed Tunnel 的 token 單獨存成 `secrets/cloudflared-token.txt`，內容只放 token，不放 `TUNNEL_TOKEN=`。檔案已排除版控與 Docker build context，不要提交或寫入 Jenkins 紀錄。

Cloudflared 映像以非 root 使用者執行；Compose 的檔案型 secret 直接掛載主機檔案，需確保容器使用者可讀取。可讓 `secrets/` 目錄由部署帳號持有且權限為 `700`，token 檔為 `644`；父目錄限制主機上的其他使用者，容器只取得單一唯讀 secret。不要把含 token 的命令存入 shell history。

在 Cloudflare Tunnel 後台新增網站的公開網域路由，Service 設為 `HTTP`，URL 設為 `erp_service:8080`。不使用 `localhost:8080`，因為 localhost 在 cloudflared 容器內指向自身。Tunnel 需要 OMV 對外連線；不需要為 Tunnel 額外發布主機連接埠。此設定使用官方 [`--token-file`](https://developers.cloudflare.com/tunnel/reference/run-parameters/) 參數。

Compose 設定 `ERP_TLS_PROXY=1`，容器內的 HTTP 供反向代理使用；主機埠僅發布於 `127.0.0.1:8080`，供 OMV 本機健康檢查。瀏覽器請使用 Tunnel 的 HTTPS 網域。目前 Go 僅在直接收到 TLS 請求時設定 Secure Cookie；本配置由 cloudflared 以 HTTP 轉送，因此 Go 回傳的工作階段 Cookie 不會自動包含 Secure。`--tls-proxy` 目前控制監聽設定，不能視為 Cookie Secure 或來源過濾的保證，詳見 [Go 後端設計](go-backend.md)。Cloudflare 的帳號、網域與路由需在實際後台設定，專案設定不會自動建立。

## 建置與啟動

以下指令是排除下方「目前設定差異」後的手動部署方式；目前 Compose 仍有重複目標宣告，Jenkins 已依正規化結果檢查；若既有容器來源不同仍會停止，不能僅因 config 成功就直接更新既有服務。預設網站映像現為 `erp-site:latest`，Jenkins 則使用每版 CI 標籤。

```bash
docker compose config --quiet
docker compose build erp_service
docker compose up -d
```

上述直接建置方式供手動維護使用；Jenkinsfile 包含自動部署階段，但本次沒有確認 OMV Job 已啟用或成功執行。維護最近一次成功發布的版本時，先設定實際的 `OMV_DEPLOY_DIR`、`OMV_COMPOSE_PROJECT`，再使用保存配置，避免根目錄 Compose 預設標籤將網站切回舊映像：

```bash
unset ERP_IMAGE
release_dir=$(cat "$OMV_DEPLOY_DIR/.jenkins-deploy/current-release.txt")
docker compose --env-file "$release_dir/image.env" --project-name "$OMV_COMPOSE_PROJECT" \
  --project-directory "$OMV_DEPLOY_DIR" -f "$release_dir/docker-compose.yml" ps
```

回復先前成功版本時，將 `release_dir` 指定為該版本目錄，以相同 Compose 前置參數執行 `up -d --no-deps --no-build --pull never --wait --wait-timeout 300 erp_service`。首次接管若尚無先前發布目錄，由 Jenkins artifact 或失敗版本目錄取得 `previous-image-id.txt`，確認映像仍存在並建立回復標籤，再以原部署 Compose 明確指定該標籤；不要只重新執行失敗版本。回復不會回復已寫入的業務資料。

第一次切換容器前，確認既有 systemd 網站沒有占用 8080，並由維運人員將原服務的員工照片複製至本 Compose 的 `staff_photos` volume。新的 named volume 不會自動取得舊服務檔案。來源文件、SOP 上傳與題目附圖均在容器的 `/app/data`，備份位置須依實際 bind／volume 掛載決定；SQLite 的 `/app/database` 與相鄰日誌須另外備份。

## 驗證與維護

```bash
docker compose ps
docker compose logs --tail 100 erp_service cloudflared
curl --fail --show-error http://127.0.0.1:8080/api/health
```

網站健康檢查通過才啟動 cloudflared。確認 Tunnel 已連線後，再透過實際公開網域檢查首頁與登入。本機健康檢查不等於公開網域驗收。SOP 同步在網站啟動後於背景執行，健康檢查成功不表示文件同步完成，可由同步完成或失敗的記錄確認。`restart: unless-stopped` 會在程序退出時重啟，單純 unhealthy 不會自動重啟。

更新程式需重建映像並重新建立網站容器；更新 `.env` 後需重啟網站。更新 token 檔後可用 `docker compose up -d --force-recreate cloudflared` 重新建立 Tunnel 容器，讓檔案掛載更新。`docker compose down` 保留照片 volume；不要使用 `down -v`，除非確定要刪除照片資料。

本次未操作遠端 OMV、既有 MSSQL 或 Cloudflare 帳號。先前 SSH 主機指紋尚待核對的限制維持有效。

## 前端模組與教育訓練更新檢查

前端使用瀏覽器原生 ESM；發布前以實際瀏覽器確認模組載入與操作。runtime 必須包含整個 `page/`：HTML 僅引用 `static/js/script.js`，入口再載入 API、主題、分頁及各頁控制器；Canvas 遊戲位於 `static/js/game/canvas/`，工作面板與 module Worker 位於 `static/js/workflow/canvas/`。Go WASM 配套檔仍在 `static/golang-runtime/`，Python Worker 保留 Pyodide 0.25.1／Python 3.11 的固定版本。

題庫程式更新需重建映像以更新 Go 內嵌 SQL，正常結構不需資料重編或增加應用帳號的 ALTER 權限。既有資料庫若已遺失 QuestionNo 或外鍵，需另外完成一次性關聯修復，詳見題庫維護文件。重新建立容器後，確認題庫的科目與章節連動、內部編號不顯示，以及 exam.html 的 SOP 目錄與章節查閱。健康 API 成功不代表這些介面流程已驗收；既有作答關聯另見 [題庫維護](question-bank.md)。

## 目前設定差異（2026-12-18）

2026-12-17 的紀錄只更新文件；目前 Jenkinsfile 已包含先前加入的掛載驗證。本輪只更新 Readme.md 與 docs Markdown，沒有修改 Jenkinsfile、Compose、Dockerfile 或正式容器。重複掛載及圖片路徑差異保留記錄，需由維運另行決定配置。

| 項目 | 目前檔案與影響 |
| --- | --- |
| `/app/data` | 同一目標同時宣告 `./data` bind mount 與 `data:/app/data` named volume。本機 Compose 解析成功，但正規化結果採 named volume，不能假定主機 ./data 是實際資料來源 |
| Jenkins 掛載檢查 | 建置後比對正規化 Compose 與既有容器；bind 比對 Source，volume 比對實際 Name，並核對 RW。原本要求 data 必為 bind 的限制已移除，但不允許自動切換既有來源 |
| `/app/database` | 既有主機 `./database` bind mount；Jenkins 建置前檢查目錄可寫及必要種子 SQL，建置後比對既有掛載。這不等於已實測網站使用者的寫入權限或 SQLite 健康 |
| Tunnel 認證 | 命令保留 `--token-file /run/secrets/cloudflared_token`，又有 `TUNNEL_TOKEN=${CLOUDFLARED_TOKEN}`。Jenkins 的 image.env 只含 ERP_IMAGE；配置檢查與只更新網站時明確以空 CLOUDFLARED_TOKEN 插值，避免讀入或保存額外 token。手動命令仍需核對雙重來源；本次未驗證 cloudflared 的實際選用 |
| 資源配置 | 網站 100m、2 CPU；cloudflared 128m、0.5 CPU，名稱 ERP_Cloudflared。保留設定，未量測記憶體或執行效能 |
| 建置內容 | `.dockerignore` 例外允許 database/Playground.db，檔案存在時可能被 COPY 帶入映像；執行期實際資料仍以 bind mount 為準 |

上述正規化使用本機 Compose 與空 env-file，未讀取或列出網站 .env／token 的值。2026-12-17 的解析曾有 Docker 設定檔權限及 CLOUDFLARED_TOKEN 未設定警告；2026-12-18 以空值明確插值後僅有本機 Docker 設定檔權限警告。解析成功只代表配置可被本機 Compose 接受，不代表掛載、認證、映像、資料庫或 OMV Job 已驗收。不同版本或 OMV 實際使用的 Compose 檔案仍需在主機另行核對。

目前 Jenkins 僅更新 erp_service，因此不會自動套用 cloudflared 的名稱、資源或 token 設定更動。健康 API 涵蓋網站與 SQL Server，不會驗證 SQLite 寫入、SOP 上傳、客戶諮詢及所有前端操作。完整發布驗收還需檢查這些流程。

## 掛載驗證階段與執行條件

新增 `Verify persistent mounts` 位於映像建置後、網站更新前。先取得 `docker compose config --format json` 與 `docker inspect` 的 Mounts，透過 stdin 送入新映像內的 Python 比對；驗證容器使用 `--read-only --network none`，不掛載主機目錄或 Docker socket，不啟動網站，也不把完整配置存為 artifact。agent 只需原有 Git／Docker／Compose，無須另安裝 Python 或 Jenkins JSON 外掛。

必要掛載為 `/app/.env`、`/app/data`、`/app/database`、`/app/page/static/staff`，新舊兩邊都須存在。只有首次增加的 `/app/page/static/product-images` volume 可在既有容器缺少時繼續；若它已存在，仍須比對來源及模式。其他新掛載或移除既有掛載會停止。驗證不搬移資料、不調整 volume 名稱、不自動初始化 SQL Server，資料來源差異須另行人工處理。

目前 catalog.py 寫入 `/app/data/product-images`，Compose 的 product_images volume 卻掛在 `/app/page/static/product-images`。首次新增掛載不等於商品圖片已被保存在該 volume；實際備份仍以 data 來源內的 product-images 為準。商品結構更新見 [營運／公告／商品](sales-catalog.md)。

正規化與一次性容器參數依 [Docker Compose config](https://docs.docker.com/reference/cli/docker/compose/config/) 與 [docker container run](https://docs.docker.com/reference/cli/docker/container/run/)。先前更新曾檢查 Shell／內嵌 Python 語法、正規化配置與記憶體掛載案例。本輪沒有重跑這些檢查，也未拉取或建置映像、執行驗證容器或連線 OMV／Jenkins。通過掛載比對不代表新表 DDL、SQLite 寫入、上傳圖片或頁面流程已完成驗收。

## 2026-12-18 文件與靜態驗證紀錄

先前 Jenkinsfile 更新紀錄：四段 Jenkins Shell 的語法檢查、內嵌 Python AST 檢查及九個記憶體掛載案例通過，涵蓋一致配置、首次新增商品 volume、data 型別切換、SQLite 來源變更、照片 volume 改名、.env 讀寫模式改變、缺少必要掛載、移除既有掛載與未核准新掛載。本機 Compose 正規化仍選用 data named volume。

未執行 Jenkins Declarative Linter 或實際 Job，未執行 docker build／run／up，也未開啟 SQLite 或 SQL Server；通過語法與隔離案例不代表實際部署通過。該次修改包含 Jenkinsfile；本輪僅修改 Readme.md 與專案 docs Markdown，沒有修改 Jenkinsfile 或附加 agents/history.md。

## 目前前端目錄對發布的影響

Dockerfile 的 runtime 階段使用 `COPY page/ ./page/`，會一起包含各頁 HTML template、`static/js/api/`、`crm/`、`index/`、`exam/`、`mis/`、`staff/`、`workflow/`、`game/` 及 `static/png/`。現有流程不需要新增前端套件安裝或打包階段；本輪依目前檔案說明此行為，未調整 Pipeline。

GitHub 推送時需包含原始碼已引用的新子目錄與配對 HTML；本機尚未納入提交的檔案不會被 Jenkins checkout 取得。發布後需檢查瀏覽器載入 template-view.js、各頁分支、Go／Python module Worker 與 Go WASM 是否成功。`/api/health` 與目前 Go vet／映像建置流程不會自動驗證這些瀏覽器流程；完整路徑見 [前端版面](../../page/docs/frontend-layout.md)。

## 作廢／封存版本的發布相依（2026-12-19）

目前工作區新增 lifecycle.py、staff/review-queue.js、mis/catalog-maintenance.js、index/quick-menu.js 與對應樣式／圖片。Dockerfile 已整批複製 backend/src/ 與 page/，無須為新模組新增複製指令，但 Jenkins 只能取得已提交推送的檔案。

更新前另由維運核對 Company 的 OperationStates、AnnouncementStates、InquiryStates 及相關主檔。Pipeline 不套用 DDL，正常啟動也不補建狀態表；健康 API 通過不代表公開諮詢新增、公告查詢、部門日報授權或永久處置已驗收。Go 內嵌查詢與 Python／前端須同版本更新，回復舊映像亦不回復業務狀態與資料。

本輪只更新文件，保留 Jenkinsfile、Compose 與 Dockerfile；先前的 Compose 正規化、Shell／Python 語法與掛載案例是歷史紀錄，本輪未重跑，也未連線 OMV 或 Jenkins。
