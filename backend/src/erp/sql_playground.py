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
    """以 SQLite 編譯階段授權阻擋附加檔案及資料庫層級操作。"""
    forbidden = {
        sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH, sqlite3.SQLITE_TRANSACTION,
        sqlite3.SQLITE_CREATE_VTABLE, sqlite3.SQLITE_DROP_VTABLE,
        sqlite3.SQLITE_CREATE_VIEW, sqlite3.SQLITE_DROP_VIEW,
        sqlite3.SQLITE_CREATE_TRIGGER, sqlite3.SQLITE_DROP_TRIGGER,
        sqlite3.SQLITE_CREATE_TEMP_VIEW, sqlite3.SQLITE_DROP_TEMP_VIEW,
        sqlite3.SQLITE_CREATE_TEMP_TRIGGER, sqlite3.SQLITE_DROP_TEMP_TRIGGER,
    }
    if action in forbidden or (database and database not in ("main", "temp")):
        return sqlite3.SQLITE_DENY
    if action == sqlite3.SQLITE_PRAGMA and (first or "").lower() not in {
        "table_info", "table_xinfo", "table_list", "index_list", "index_info", "foreign_key_list",
    }:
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


def _transaction_marker(statement: str) -> str:
    """辨識整批交易外框；真正 SQL 仍交給 SQLite 編譯與授權。"""
    text = re.sub(r"--[^\n]*|/\*.*?\*/", "", statement, flags=re.DOTALL).strip().rstrip(";").strip().upper()
    if re.fullmatch(r"BEGIN(?: (?:DEFERRED|IMMEDIATE|EXCLUSIVE))?(?: TRANSACTION)?", text):
        return "begin"
    if re.fullmatch(r"(?:COMMIT|END)(?: TRANSACTION)?", text):
        return "commit"
    if re.fullmatch(r"ROLLBACK(?: TRANSACTION)?", text):
        return "rollback"
    return ""


def execute(sql: str) -> dict[str, Any]:
    """在固定檔案執行完整批次，錯誤時回復全部資料與資料表變更。"""
    if not isinstance(sql, str) or not sql.strip() or len(sql) > MAX_SQL_LENGTH:
        raise ValueError(f"請輸入 SQL，最多 {MAX_SQL_LENGTH} 個字元。")
    command = sql.strip().lower()
    if command == ".tables":
        sql = "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    elif command == ".schema":
        sql = "SELECT name, sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY type, name"
    statements = _statements(sql)
    rollback = False
    if statements and _transaction_marker(statements[0]) == "begin":
        if len(statements) < 2 or _transaction_marker(statements[-1]) not in ("commit", "rollback"):
            raise ValueError("BEGIN 與 COMMIT／ROLLBACK 必須放在同一次送出的批次內。")
        rollback = _transaction_marker(statements[-1]) == "rollback"
        statements = statements[1:-1]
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
        connection.setlimit(sqlite3.SQLITE_LIMIT_ATTACHED, 0)
        connection.execute("BEGIN IMMEDIATE")
        connection.set_authorizer(_authorize)
        connection.set_progress_handler(lambda: int(time.monotonic() - started > EXECUTION_SECONDS), 1000)
        results = []
        result_size = 0
        for index, statement in enumerate(statements, 1):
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
                        raise ValueError("結果超過 1 MB，請減少欄位或使用 LIMIT；本批次已回復。")
                    rows.append(shown)
            result = {"statement": index, "columns": columns, "rows": rows,
                      "affected": max(0, cursor.rowcount), "truncated": truncated}
            result_size += len(json.dumps(columns, ensure_ascii=False).encode("utf-8")) + 200
            if result_size > MAX_RESULT_BYTES:
                raise ValueError("結果超過 1 MB，請減少欄位或使用 LIMIT；本批次已回復。")
            results.append(result)
            cursor.close()
        connection.set_progress_handler(None, 0)
        connection.set_authorizer(None)
        if rollback:
            connection.rollback()
        else:
            connection.commit()
        return {"results": results, "elapsed_ms": round((time.monotonic() - started) * 1000),
                "database": "Playground.db", "engine": "SQLite", "row_limit": MAX_ROWS, "committed": not rollback}
    except sqlite3.Error as exc:
        if "not authorized" in str(exc).lower():
            raise ValueError("只允許查詢、DML 與資料表／索引 DDL；禁止切換或刪除資料庫及檔案存取。BEGIN 與 COMMIT／ROLLBACK 請放在同一批次最外層。") from exc
        if "interrupted" in str(exc).lower():
            raise ValueError("SQL 執行超過 5 秒，本批次已回復。") from exc
        raise ValueError(f"SQL 錯誤：{exc}；本批次已回復。") from exc
    except OSError as exc:
        raise ValueError("無法開啟練習資料庫，請確認 database 目錄可寫入。") from exc
    finally:
        if connection:
            connection.set_progress_handler(None, 0)
            connection.set_authorizer(None)
            connection.close()
        LOCK.release()
