# 前端版面與主題維護

核對日期：2026-12-17。

每個頁面只引用 `page/static/css/` 下的同名 CSS，由頁面 CSS 透過 `@import` 載入 `style.css` 的主框架與共用元件，以及需要的功能樣式。HTML 唯一 JavaScript 入口為 `page/static/js/script.js`，使用 type="module"。入口先初始化 Theme 與分頁，再依 body 的 data-page 載入頁面控制器。ES Modules 在文件解析後執行，主題不再以獨立傳統 script 提前執行。

## 靜態資源路徑

- 樣式表放在 `page/static/css/`；頁面與共用模組放在 `page/static/js/`，Canvas 功能與 Worker 放在 `page/static/js/canvas/`。
- HTML 只載入同名樣式表（例如 `home.html` 使用 `./static/css/home.css`）與唯一模組入口 `./static/js/script.js`；頁面不直接載入 theme.js 或功能模組。
- 各頁 CSS 先引用 `style.css`，再引用功能樣式，最後放頁面專用規則與響應式配置。`style.css` 保留主框架、按鈕、表單、卡片及跨頁共用工作區；`theme.css` 由它統一載入。
- `game.css` 引用 `canvas/canvas.css`、`canvas/teris.css`、`canvas/fight.css`、`canvas/python.css`；`workflow.css` 也引用 `canvas/python.css`，供現有 Python／Go／SQL 編輯器使用。`exam.css` 依序引用 `exam/exam-layout.css` 與 `exam/exam-floating.css`，保留浮動工具覆寫基礎作答版面的順序；`mis.css` 引用 `adventure-editor.css`。
- 共用 API 與 HTML 跳脫等函式從 `./api.js` 匯入，分頁從 `./panel.js` 匯入；功能模組不反向匯入啟動入口，避免循環。頁面控制器以物件 init 管理私有狀態與函式，重複 init 不會再綁事件。
- CSS 的圖片網址相對於 CSS 檔案位置，例如共用背景使用 `url("../appicon.png")`；HTML 或動態插入 HTML 的圖片網址則相對於頁面。
- Worker 使用 `new URL(..., import.meta.url)` 與 `type: module`；Python 載入固定版 pyodide.mjs，Go Worker 使用 `../../golang-runtime/` 載入 WASM 與配套 wasm_exec.js，執行資源仍在 `page/static/golang-runtime/`。
- Go 的 `/style.css` 相容路由對應 `page/static/css/style.css`；新增或修改引用時，檔名大小寫須與檔案一致，以支援 Linux 部署。

桌面與手機載入相同的基礎 CSS、主題腳本與頁面模組。驗收手機版時，除檢查 viewport 與響應式斷點，也應在瀏覽器網路面板確認這些資源、模組及圖片沒有 404，並分別檢查深淺色模式。

## 頁面結構

以 `workflow.html` 為基準：`portal-shell` 包含側欄 `portal-sidebar` 與主區 `portal-main`；主區依序放置 `portal-topbar`、`portal-content`。官網與員工登入頁採無側欄配置，選單置於上方；各自的排列與響應式規則放在 `index.css`、`employee-login.css`。

多欄操作區以 `staff.html` 的員工管理配置為基準，加入 `workspace-layout` 共用外框、分隔線與面板。`portal-grid` 使用等寬雙欄；首欄為 `narrow` 時採左側工具欄與右側內容，首欄為 `wide` 時則反向排列。表單、清單、篩選與明細的既有 ID 保留。

## 色彩與共用參數

色彩、陰影、圓角、側欄寬度、內容與面板間距的共用預設值集中在 `theme.css` 的 `:root`，頁面可另外覆寫自己的參數。新增介面使用 `--surface`、`--surface-subtle`、`--ink`、`--muted`、`--line` 等語意變數；品牌區使用 `--brand-deep`、`--on-brand`，避免將固定白色直接用在一般介面。

深色模式透過根元素的 `data-color-mode="dark"` 覆寫參數。官網既有的 `body[data-theme]` 是品牌配色，與深淺色模式分開。首次使用依系統偏好，手動選擇後存入 `localStorage` 的 `erp-color-mode`，跨頁、重新載入與其他已開啟的分頁同步。儲存空間不可用時，仍可在目前頁面切換。

## 響應式配置

共用斷點在 `style.css` 與各頁 CSS 維護；作答浮動工具另由 `exam/exam-floating.css` 處理，680px 以上使用右側面板。

- 600px 以下：表單改為單欄、頂列分頁獨占一列、按鈕群組換行，員工名冊與資料表不撐開整頁。
- 960px 以下：側欄轉上方橫向導覽，多欄工作區上下堆疊，保留表格容器內捲動。
- 超過 960px：沿用桌面側欄與多欄工作區。

新增寬表格應放在 `.table-scroll` 或 `.staff-table-scroll` 等可捲動容器內，不要隱藏整頁溢位以掩蓋內容裁切。工作面板的文字表格使用 `.workflow-table-scroll`，儲存格允許換行。

## 工作面板的穿越冒險

穿越冒險位於 `page/workflow.html` 的第六分頁 `section#pl6`，由 `panel.js` 與其他工作面板分頁共同控制顯示；`workflow.js` 依序對應 SD（`pl1`）、Go（`pl2`）、Python（`pl3`）、SQL（`pl4`）、IP／遮罩（`pl5`）與冒險（`pl6`）。SQL 已透過員工／CSRF API 使用伺服器 SQLite，包含物件總管、CRUD 範本與結果表格，詳見 [SQLite Playground](sql-playground.md)。`adventure.js` 以 ES Module 載入，首次切入才取得員工、世界與存檔資料。`game.html` 提供五個影音與三個遊戲分頁，不載入冒險腳本。

存檔選擇區使用 `workflow.css` 的 `workflow-panel`；進入存檔後使用題庫維護及員工管理的 `staff-manager-workspace workspace-layout`，側欄沿用 `organization-pane`，主區沿用 `staff-master-detail`、`staff-directory-pane` 與 `staff-detail-pane`，分別顯示角色資訊、場景操作與敘事歷程。卡片、按鈕、表單與分頁沿用 `portal-card`、`card-head`、`btn`、`form-grid` 與 `admin-tabs`，不再引用 `adventure.css`。`workflow.css` 補充 `pl6` 的排列、進度條、原生建立角色對話框及手機內容切換。MIS 的流程畫布由 `mis.css` 引用 `adventure-editor.css`，維持原有縮放、節點與連線樣式。

## 教育訓練與 SOP

`exam.js` 管理學科、術科及 SOP 三個互斥分頁，切換後同步調整考試浮動工具。`manuals.js` 的 ManualReader 管理文件目錄、分類搜尋、章節與讀取狀態，文件內容以跳脫後的純文字呈現。快速切換文件或返回目錄時丟棄過期回應，失敗可按重新讀取重試。

MIS 題庫的檢視篩選與批次分類操作分開。先選科目才啟用章節，切換科目會清除章節與不再可見的批次勾選。題目 Id／QuestionNo 不顯示於清單、編輯提示或題庫資料表查閱；API 與 hidden／data 屬性保留操作識別，不能從畫面隱藏推論為權限控制。

新增 Canvas 遊戲可沿用 `canvas/setup.js` 的 CanvasSurface 取得畫筆，並由 Theme.colors() 讀取主題色；鍵盤事件須限制在自己的啟用分頁，切走時暫停，不在全域建立遊戲狀態。Python 與 Go Playground 只在對應分頁啟用後載入執行環境。

## 影音與工作面板的載入行為

`panel.js` 完成顯示切換後發出 panelchange，影音與工作面板依目標分頁更新。workflow.js 只載入目前開啟的工具模組，各分頁初始化失敗互不阻擋；Go／Python 的實際執行環境狀態顯示於各自面板。穿越冒險的頭像為選用元素，缺少圖片區域時仍可呈現角色與存檔。

`game.js` 先透過 `requireEmployee()` 確認員工身分，再依 `panelchange` 動態載入目前影音或遊戲分頁，快取各分頁的載入結果，避免重複綁定。五個平台模組為 `media/youtube.js`、`media/bilibili.js`、`media/niconico.js`、`media/douyin.js`、`media/tiktok.js`；共用播放器位於 `media/player.js`，YouTube 縮圖模組位於 `media/youtube_thumbnail.js`。單一分頁載入失敗不會阻擋其他分頁；切換時呼叫其他控制器的 `deactivate()`，離頁呼叫 `dispose()`。

影音頁五個平台使用相同的請求與播放器生命週期。首次開啟分頁會載入保存或表單預填的網址；切換時卸載隱藏播放器，避免背景聲音。新的解析請求取消舊請求，失敗時清除舊播放器及影片資訊；縮圖工具保留獨立操作。PNG 參數讀取會驗證完整檔頭與區塊邊界，切換檔案捨棄過期結果，預覽網址於替換或離開頁面時釋放。

Go 對 HTML、JavaScript、CSS 回傳 Cache-Control: no-cache，讓瀏覽器重新驗證未帶版本號的模組，避免新 HTML 搭配舊 JS。套用此後端設定需重建及重啟 Go；首次切換既有舊快取時可使用強制重新整理。

## 影音頁的 Canvas 遊戲

三個遊戲位於 `game.html`，與影音共用分頁生命週期；原始碼位於 `page/static/js/canvas/`，共用畫布工具為 `setup.js`。版面由 `game.css` 統一引用 `canvas.css`、`teris.css` 與 `fight.css`。

| 分頁 ID | 模組 | 操作 |
| --- | --- | --- |
| `teris` | `teris.js` 的 `TetrisGame` | WASD／方向鍵移動與旋轉，空白鍵直落，C／R 儲存或交換，P／Pause 暫停 |
| `pacman` | `pacman.js` 的 `PacmanGame` | WASD／方向鍵移動，觸控畫面四個方向區域，P／Pause 暫停 |
| `fight` | `fight.js` 的 `StarFighterGame` | WASD／方向鍵移動，空白鍵／Z 射擊，1～5 切換武器，Q／E／R／F 使用技能，P／Pause 暫停 |

遊戲事件須限制在自己的啟用分頁；切換分頁暫停，離頁釋放事件及動畫資源。以上依 HTML 與控制器原始碼整理，未在本次文件更新重新驗證實際遊戲操作。

## 官網、CRM 與 IP／遮罩

`script.js` 的頁面控制器包含 `crm`；八個內部業務頁面共用含「顧客管理」的導覽。官網與員工登入頁採頂部導覽，`index.css`、`employee-login.css` 另引用 Halfmoon 2.0.2 CDN；外部樣式載入失敗時的版面需另行驗收。

官網 `index.js` 初始化 `ContactForm`，`contact-form.js` 與 `captcha.js` 負責表單及後端出題／前端繪圖；`crm.js` 只提供分類、搜尋、分頁及明細，讀取前驗證員工，詳見 [CRM 介面](crm.md)。

`ipmask.js` 的 `IpMask` 只操作 `pl5` 內元素，提供 IPv4／CIDR／點分遮罩、主機範圍、二進位、子網路數／主機數切割、搜尋、複製與 F2 範例。最多顯示前 1,024 個子網路，搜尋與複製也只處理已列出的資料，不呼叫 API 或修改作業系統網路設定。

本次僅核對原始碼與資源引用，未重新操作瀏覽器或驗收裝置版面。
