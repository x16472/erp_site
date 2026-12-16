# SOP 來源文件上傳

更新日期：2026-12-16。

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
- 容器沿用 `/app/data` 的既有持久化掛載，無須將上傳文件烘焙進映像；備份應包含來源、處理結果及 SQL Server。

目前已在暫存目錄驗證 DOCX 上傳、擷取、格式／路徑拒絕與防覆寫；未向正式文件目錄寫入測試檔，也未執行正式同步。
