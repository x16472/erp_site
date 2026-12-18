# Golang Playground 維護說明

核對日期：2026-12-19。

工作面板第二分頁 `pl2` 為 Golang Playground，沿用 Python 分頁的上方編輯器、下方命令列與共用 CSS。根元素為 `golang_canvas`，控制項使用 `golang-` 前綴。

## 操作

- 編輯上方 `main.go`，按「執行 main.go」或 Ctrl / Command + Enter 執行。
- 「格式化 gofmt」或命令列 `go fmt main.go` 使用 Go 的 `go/format` 格式化編輯內容。無法解析時保留原程式碼並顯示錯誤。
- 標準輸入須在執行前填妥，可透過 `fmt.Scan`、`bufio.Scanner` 或 `os.Stdin` 讀取；每次操作重新讀取，資料結束後為 EOF。
- 命令列支援 `go run main.go`、`go fmt main.go`、`gofmt main.go`、`go version`、`help`、`clear`、`reset`。
- 也能直接輸入 Go 運算式、宣告及 `import "fmt"` 等互動指令。多行區塊輸入到結束大括號後執行，方向鍵上下可選取歷史指令。
- 每次執行 `main.go` 都使用新的 Worker；程式結束後釋放背景 goroutine，重新建立獨立的互動環境。互動指令之間保留變數，執行檔案或重設後會清除。
- 「停止」可終止無窮迴圈，之後使用「重設環境」重新啟動。編輯內容與標準輸入仍保留。

## 執行環境與限制

使用 Yaegi 0.16.1 解譯 Go，執行環境由 Go 1.22.12 編譯成 WebAssembly。這是瀏覽器內的 Go 解譯環境，語法與函式庫相容性以 Yaegi 為準。沒有提供主機 Shell、`go get`、外部 Go modules、原生編譯或完整的主機檔案與程序操作。

部署使用已建置的靜態檔案，主要後端及 `requirements.txt` 不需修改，瀏覽器 Playground 不要求主機安裝 Go；網站後端若採 systemd 直接建置，仍須依後端部署文件準備 Go。程式碼與標準輸入不會送到外部編譯服務。

執行環境只在首次開啟第二分頁時載入。壓縮後的 `golang.wasm.gz` 約 8 MB，由瀏覽器 `DecompressionStream` 解壓縮，因此需使用支援此功能的現代瀏覽器。支援 Cache Storage 時會以 `golang-playground-` 前綴保存快取；其他情況使用正常下載與瀏覽器 HTTP 快取。不使用 Cookie 儲存執行檔或建立不存在的套件安裝清單。

## 檔案

- `page/static/js/workflow/canvas/golang.js`：介面、指令歷史、Worker 生命週期及格式化回填。
- `page/static/js/workflow/canvas/golang-worker.js`：載入 WASM、瀏覽器快取、輸出緩衝與每次輸出上限。
- `page/static/golang-runtime/`：壓縮 WASM、配對的官方 `wasm_exec.js` 與 Go／Yaegi 授權文件，部署時須一併包含。
- `page/static/css/canvas/python.css`：Python 與 Go 共用排版，以各自的根元素限定範圍，沿用 `style.css` 的元件與色彩。
- `page/tools/go-playground/`：僅用於建置前端 WASM 的原始碼、固定依賴與建置腳本；不提供伺服器功能。來源檔為 `playground_js_wasm.go`，與網站入口 `backend/cmd/erp/main.go` 區分；頁面編輯器中的 `main.go` 是使用者練習檔名。

## VS Code 平台辨識

附屬程式 `playground_js_wasm.go` 使用 `//go:build js && wasm`，因為 `syscall/js` 僅適用瀏覽器 WASM。gopls v0.15.0 以上可依檔案的建置限制建立對應的平台範圍；後端維持主機原生平台。若更新後仍顯示舊診斷，可執行 VS Code 的 `Go: Restart Language Server`；較舊版本需先更新 Go 語言伺服器。參考 [gopls 工作區說明](https://go.dev/gopls/workspace)。

## 重新建置

在專案根目錄執行 `powershell -NoProfile -File page/tools/go-playground/build.ps1`。需要本機 Go 啟動工具，以及首次下載固定工具鏈與 Yaegi 時的網路連線。建置快取放在已忽略的 `.deps/go-playground/`，環境變數在腳本結束後還原，不變更系統的 Go 設定。

腳本使用 Go 模組校驗碼驗證依賴，並檢查 `wasm_exec.js` 的固定 SHA-256。修改 WASM 原始碼並重新建置後，須同步更新 `golang-worker.js` 的 `GOLANG_BUILD`，避免沿用舊快取。

## 歷史驗證與本次核對

既有紀錄曾以 Edge 實測範例程式、UTF-8 標準輸入、語法錯誤、panic、多行 REPL、格式化、即時輸出、goroutine／channel、輸出上限、瀏覽器快取、背景工作釋放、停止無窮迴圈及重啟、遊戲鍵盤隔離、390px 手機版面與深色模式；範例執行過程沒有外部編譯請求。

官方參考：[Yaegi v0.16.1 說明與限制](https://github.com/traefik/yaegi/tree/v0.16.1)、[配對的 Go 1.22.12 JavaScript 執行環境](https://github.com/golang/go/blob/go1.22.12/misc/wasm/wasm_exec.js)。

HTML 由 script.js 統一啟動 workflow.js；Worker 以 import.meta.url 解析位置，使用 module 模式載入。搬移時須連同 workflow/canvas/ 子目錄與 Go WASM 配套資源一起部署。

2026-12-17 的文件更新只核對控制器、Worker、版本常數與檔案引用；未重新執行範例、安裝套件或驗收瀏覽器。SQL 使用伺服器 SQLite，與本文件的瀏覽器 Worker 執行環境不同。

2026-12-18 重新核對目前模組與版本常數，瀏覽器 Worker 的執行方式未變。新共用 RecordEditor 不載入本工具；預設圖搬至 static/png/ 不影響 WASM 資源相對路徑。Jenkins 的臨時 Python 掛載驗證容器也不是此 Playground 的執行環境。本次沒有重建 WASM、執行範例、安裝套件或更新瀏覽器快取。

## 搬移後的載入鏈

`script.js` → `workflow.js` → `workflow/canvas/golang.js` → 同目錄 `golang-worker.js`。控制器以 `new URL('./golang-worker.js', import.meta.url)` 建立 module Worker；Worker 再以 `new URL('../../../golang-runtime/', import.meta.url)` 找到 static/golang-runtime。移動 Worker 時不能沿用舊位置的兩層上溯路徑。

目前 `GOLANG_BUILD` 為 `yaegi-0.16.1-go1.22.12-2`，用於 WASM／wasm_exec.js 查詢參數及 Cache Storage 名稱。這次目錄整理不代表已重建 WASM 或需要另裝 Go 套件；頁面框架仍在 workflow.html，工具的輸出主要以文字呈現，沒有透過 TemplateView 執行使用者的 Go 程式。

## 2026-12-19 核對

Go 仍位於 workflow.html 的 pl2，使用 workflow/canvas/golang.js 與同目錄 Worker；GOLANG_BUILD 仍為 yaegi-0.16.1-go1.22.12-2，WASM 從 ../../../golang-runtime/ 載入。新增官網快捷模組、staff 待審佇列及 MIS 商品管理沒有接管此工具，也沒有增加後端 Go 編譯 API。本輪未重建 WASM、下載執行資源或重新執行範例。
