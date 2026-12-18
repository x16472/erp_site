# Python Playground 維護說明

核對日期：2026-12-19。

工作面板第三分頁使用 Pyodide 0.25.1，內含 CPython 3.11.3。程式在獨立 Web Worker 執行，無須安裝伺服器套件或修改主要後端。首次切到此分頁時才載入執行環境。

## 操作

- 上方編輯 `main.py`，使用執行按鈕或 Ctrl / Command + Enter 執行。Tab 插入四個空格，Enter 延續縮排。
- 下方可輸入 Python 指令，與 `main.py` 共用變數。多行區塊使用空白行結束，方向鍵上下可選取歷史指令。
- `input()` 與 `sys.stdin` 讀取「標準輸入」區域，須在執行前填妥。每次執行都重新讀取這份輸入，讀完後為 EOF。
- `python main.py` 執行編輯區；`clear` 清除輸出；`reset` 重設執行環境。
- 停止會終止整個 Worker，因此也能停止無窮迴圈。使用「重設環境」重新啟動，程式碼與標準輸入仍保留。
- 命令列提供 Python 操作，不提供主機的作業系統 Shell。檔案位於瀏覽器內的暫存檔案系統。

## pip 與瀏覽器儲存

`pip install 套件名稱` 透過 micropip 安裝到瀏覽器內的 Python，可指定多個套件及 `套件名稱==版本`。僅支援 Pyodide 提供或可在 WebAssembly 使用的 wheel，無法使用一般主機的原生套件或編譯工具。

成功安裝後，以 `python_playground_packages` Cookie 保存使用者指定的套件清單，期限 30 天，路徑限定目前工作面板頁面。重新整理或重設時會依清單重新建立環境。Cookie 僅存名稱及版本，最多約 3 KB；超出容量或 Cookie 遭停用時會在命令列提示，當次安裝仍可使用。

支援 Cache Storage 的瀏覽器會將公開的 Pyodide 資產與 PyPI wheel 存入 `python-playground-pyodide-0.25.1` 快取。不支援或儲存空間不足時，改由正常網路下載與瀏覽器 HTTP 快取處理。瀏覽器可能清除快取，套件索引查詢也可能需要網路，因此還原仍須具備網路連線。

這些操作不會執行伺服器的 pip、不會寫入 `requirements.txt`，也不會呼叫網站後端 API。若需移除安裝紀錄，可在瀏覽器開發工具刪除上述 Cookie 與快取，再重設環境。

## 檔案與隔離

- `page/workflow.html`：Python 位於第三分頁 `pl3`，Go 位於 `pl2`，伺服器 SQLite 位於 `pl4`、IP／遮罩位於 `pl5`，穿越冒險位於 `pl6`。
- `page/static/js/workflow/canvas/python.js`：`python_canvas` 介面、Worker 生命週期、命令歷史與 Cookie。
- `page/static/js/workflow/canvas/python-worker.js`：Python 執行、套件安裝、標準輸入、輸出上限與公開資產快取。
- `page/static/css/canvas/python.css`：限定 `python_canvas` 的少量排版，沿用共用色彩與元件。
- 遊戲入口目前位於 `page/game.html`，由 `game.js` 載入 `game/canvas/teris.js`、`game/canvas/pacman.js` 與 `game/canvas/fight.js`；不由 Python 分頁載入。Canvas 畫布與鍵盤事件維持各遊戲的範圍，詳見 [前端版面與主題維護](frontend-layout.md)。

## 歷史驗證與本次核對

既有紀錄曾以 Edge 實測 Python 3.11.3、程式執行、Python 例外、UTF-8 標準輸入、多行 REPL、`pip install pyfiglet==1.0.2`、Cookie、wheel 快取、重新整理還原、停止無窮迴圈與重啟、遊戲鍵盤隔離，以及 390px 手機寬度。

官方參考：[Worker 整合](https://pyodide.org/en/0.25.1/usage/webworker.html)、[標準輸入與輸出](https://pyodide.org/en/0.25.1/usage/streams.html)。

HTML 由 script.js 統一啟動 workflow.js；Worker 以 import.meta.url 解析位置，使用 module 模式載入。部署時須保留 workflow/canvas/ 中的 python.js 與 python-worker.js；Pyodide 資源由固定版本 CDN 載入。Go 的本機 WASM 配套屬另一個分頁，不是 Python Worker 的相依。

2026-12-17 的文件更新只核對控制器、Worker、版本常數與檔案引用；未重新執行範例、安裝套件或驗收瀏覽器。SQL 使用伺服器 SQLite，與本文件的瀏覽器 Worker 執行環境不同。

2026-12-18 重新核對目前模組與版本常數，瀏覽器 Worker 的執行方式未變。新共用 RecordEditor 不載入本工具；預設圖搬至 static/png/ 不影響 WASM 資源相對路徑。Jenkins 的臨時 Python 掛載驗證容器也不是此 Playground 的執行環境。本次沒有重建 WASM、執行範例、安裝套件或更新瀏覽器快取。

## 搬移後的載入鏈

`script.js` → `workflow.js` → `workflow/canvas/python.js` → 同目錄 `python-worker.js`。控制器以 `new URL('./python-worker.js', import.meta.url)` 建立 module Worker，Worker 仍動態匯入 `https://cdn.jsdelivr.net/pyodide/v0.25.1/full/pyodide.mjs`；搬移模組沒有改變 Pyodide、Cookie 名稱或套件快取版本。

Python 編輯器與終端機結構仍在 workflow.html，主要以文字節點更新輸出，不依賴其他頁面的 TemplateView 範本來執行 Python。檢查載入失敗時，先區分本站 Worker 缺檔與 CDN／wheel 網路失敗；本輪只核對來源與引用，未實際下載或執行 Pyodide。

## 2026-12-19 核對

Python 仍位於 workflow.html 的 pl3，由 workflow/canvas/python.js 建立同目錄 module Worker，使用固定 Pyodide 0.25.1。staff／MIS 新管理模組與作廢流程不會改變瀏覽器 Python 套件、Cookie 或快取；終端機不是後端 Python 工作程序。本輪只核對檔案與引用，未下載 Pyodide、執行 pip 或重新驗收瀏覽器。
