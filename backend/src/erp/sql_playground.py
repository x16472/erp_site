"""固定 SQLite 練習資料庫；不使用 Company 連線或接收檔案路徑。"""

from __future__ import annotations

import json
import re
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATABASE_PATH = PROJECT_ROOT / "database" / "Playground.db"
MAX_SQL_LENGTH = 64000
MAX_STATEMENTS = 100
MAX_ROWS = 500
MAX_RESULT_BYTES = 1024 * 1024
EXECUTION_SECONDS = 5
LOCK = threading.Lock()


def _authorize(action: int, first: str | None, second: str | None,
               database: str | None, source: str | None) -> int:
    """開放 SQLite 物件操作，保留固定檔案與伺服器資源邊界。"""
    forbidden = {
        sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH,
    }
    if action in forbidden:
        return sqlite3.SQLITE_DENY
    if action == sqlite3.SQLITE_PRAGMA:
        name = (first or "").lower()
        if name in {"writable_schema", "temp_store_directory", "data_store_directory"}:
            return sqlite3.SQLITE_DENY
        if second is not None and name in {"max_page_count", "hard_heap_limit", "soft_heap_limit", "threads"}:
            return sqlite3.SQLITE_DENY
        if name == "busy_timeout" and second is not None:
            try:
                if not 0 <= int(second) <= 1000:
                    return sqlite3.SQLITE_DENY
            except ValueError:
                return sqlite3.SQLITE_DENY
        if name == "journal_mode" and (second or "").lower() == "off":
            return sqlite3.SQLITE_DENY
    if action == sqlite3.SQLITE_FUNCTION and (second or "").lower() in {
        "load_extension", "writefile", "readfile",
    }:
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def _statements(sql: str) -> list[str]:
    """使用 SQLite 的完整敘述判定，保留字串與註解內的分號。"""
    statements: list[str] = []
    pending = ""
    for character in sql:
        pending += character
        if character == ";" and sqlite3.complete_statement(pending):
            statements.append(pending)
            pending = ""
    if pending.strip() and not re.fullmatch(r"(?:\s|--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/)*", pending):
        statements.append(pending)
    if len(statements) > MAX_STATEMENTS:
        raise ValueError(f"每次最多執行 {MAX_STATEMENTS} 個敘述。")
    return statements


def _cell(value: Any) -> Any:
    """限制顯示長度並將 BLOB 轉為可閱讀的十六進位。"""
    if isinstance(value, bytes):
        return "0x" + value[:512].hex() + ("…" if len(value) > 512 else "")
    if isinstance(value, str) and len(value) > 2000:
        return value[:2000] + "…"
    return value


def execute(sql: str) -> dict[str, Any]:
    """在固定檔案依 SQLite 原生交易語意執行，不跨請求保留交易。"""
    if not isinstance(sql, str) or not sql.strip() or len(sql) > MAX_SQL_LENGTH:
        raise ValueError(f"請輸入 SQL，最多 {MAX_SQL_LENGTH} 個字元。")
    command = sql.strip().lower()
    if command == ".tables":
        sql = "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    elif command == ".schema":
        sql = "SELECT name, sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type, name"
    statements = _statements(sql)
    started = time.monotonic()
    if not LOCK.acquire(timeout=EXECUTION_SECONDS):
        raise ValueError("練習資料庫忙碌中，請稍後重試。")
    connection = None
    try:
        database_root = PROJECT_ROOT / "database"
        resolved = DATABASE_PATH.resolve()
        if resolved != database_root / "Playground.db":
            raise ValueError("練習資料庫路徑不正確。")
        connection = sqlite3.connect(resolved, timeout=1, isolation_level=None)
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA max_page_count=16384")
        connection.execute("PRAGMA temp_store=FILE")
        connection.execute("PRAGMA cache_size=-2048")
        connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 1024 * 1024)
        connection.setlimit(sqlite3.SQLITE_LIMIT_SQL_LENGTH, MAX_SQL_LENGTH * 4)
        connection.setlimit(sqlite3.SQLITE_LIMIT_COLUMN, 200)
        # VACUUM 需一個內部暫存庫；外部 ATTACH 仍由授權器拒絕。
        connection.setlimit(sqlite3.SQLITE_LIMIT_ATTACHED, 1)

        def authorize(action, first, second, database, source):
            # VACUUM 內部附加暫存庫，非空目的路徑仍禁止。
            if allow_vacuum and action == sqlite3.SQLITE_ATTACH and first == "":
                return sqlite3.SQLITE_OK
            return _authorize(action, first, second, database, source)

        allow_vacuum = False
        connection.set_authorizer(authorize)
        connection.set_progress_handler(lambda: int(time.monotonic() - started > EXECUTION_SECONDS), 1000)
        results = []
        result_size = 0
        for index, statement in enumerate(statements, 1):
            leading = re.sub(r"\A(?:\s|--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/)*", "", statement)
            allow_vacuum = bool(re.match(r"VACUUM\b", leading, re.IGNORECASE))
            cursor = connection.execute(statement)
            columns = [column[0] for column in cursor.description] if cursor.description else []
            rows = []
            truncated = False
            if columns:
                for row_index in range(MAX_ROWS + 1):
                    row = cursor.fetchone()
                    if row is None:
                        break
                    if row_index == MAX_ROWS:
                        truncated = True
                        break
                    shown = [_cell(value) for value in row]
                    result_size += len(json.dumps(shown, ensure_ascii=False).encode("utf-8"))
                    if result_size > MAX_RESULT_BYTES:
                        raise ValueError("結果超過 1 MB，請減少欄位或使用 LIMIT；未提交交易已回復，先前自動提交的敘述仍保留。")
                    rows.append(shown)
            result = {"statement": index, "columns": columns, "rows": rows,
                      "affected": max(0, cursor.rowcount), "truncated": truncated}
            result_size += len(json.dumps(columns, ensure_ascii=False).encode("utf-8")) + 200
            if result_size > MAX_RESULT_BYTES:
                raise ValueError("結果超過 1 MB，請減少欄位或使用 LIMIT；未提交交易已回復，先前自動提交的敘述仍保留。")
            results.append(result)
            cursor.close()
        connection.set_progress_handler(None, 0)
        connection.set_authorizer(None)
        if connection.in_transaction:
            connection.rollback()
            raise ValueError("交易尚未結束，未提交內容已回復；BEGIN／SAVEPOINT 與 COMMIT／ROLLBACK／RELEASE 必須在同一次送出內完成。")
        return {"results": results, "elapsed_ms": round((time.monotonic() - started) * 1000),
                "database": "Playground.db", "engine": "SQLite", "row_limit": MAX_ROWS,
                "transaction_mode": "sqlite-native"}
    except sqlite3.Error as exc:
        if "not authorized" in str(exc).lower():
            raise ValueError("此操作超出 Playground.db 範圍，或涉及檔案存取、擴充載入及伺服器保護設定；禁止刪除資料庫。未提交交易已回復，先前自動提交的敘述仍保留。") from exc
        if "interrupted" in str(exc).lower():
            raise ValueError("SQL 執行超過 5 秒；未提交交易已回復，先前自動提交的敘述仍保留。") from exc
        raise ValueError(f"SQL 錯誤：{exc}；未提交交易已回復，先前自動提交的敘述仍保留。") from exc
    except OSError as exc:
        raise ValueError("無法開啟練習資料庫，請確認 database 目錄可寫入。") from exc
    finally:
        if connection:
            connection.set_progress_handler(None, 0)
            connection.set_authorizer(None)
            connection.close()
        LOCK.release()
