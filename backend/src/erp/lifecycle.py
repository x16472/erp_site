"""作廢與不可逆管理作業；所有狀態變更以主資料列鎖序列化。"""

from __future__ import annotations

from typing import Any

from . import domain as data
from . import input as user_input

KINDS = {"operations", "announcements", "inquiries"}
OFFICE_DEPARTMENTS = {"管理部", "財務部", "人事部"}
FACTORY_DEPARTMENTS = {"營運部", "製造部", "研發部"}


class Forbidden(ValueError):
    """已驗證身分沒有執行此業務的權限。"""


def campuses(department: str) -> tuple[str, ...] | None:
    if department == "資訊部":
        return None
    if department in OFFICE_DEPARTMENTS:
        return ("MANOR", "SALON")
    if department in FACTORY_DEPARTMENTS:
        return ("CRAFT", "MINE")
    return ()


def require_campus(employee: dict[str, Any], campus: str) -> None:
    allowed = campuses(employee.get("department", ""))
    if allowed is not None and campus not in allowed:
        raise Forbidden("此部門無權使用該據點的營運日報")


def operation_records(employee: dict[str, Any]) -> list[dict[str, Any]]:
    allowed = campuses(employee.get("department", ""))
    if allowed == ():
        return []
    values = ("*", "", "") if allowed is None else ("", *allowed)
    rows = data._fetch("operations.scope.list", values)
    if rows:
        activities = data._fetch("domain._operation_submissions.2", ("", ""))
        by_submission: dict[str, list[dict[str, Any]]] = {}
        visible = {row["id"] for row in rows}
        for activity in activities:
            key = activity.pop("submission_id")
            if key in visible:
                by_submission.setdefault(key, []).append(activity)
        for row in rows:
            row["activities"] = by_submission.get(row["id"], [])
    return rows


def lock(cursor: Any, kind: str, key: str) -> Any:
    if kind not in KINDS:
        raise ValueError("作廢項目不正確")
    row = cursor.execute(f"lifecycle.{kind}.lock", key).fetchone()
    if not row:
        raise ValueError("資料已不存在，請重新整理")
    return row


def require_active(cursor: Any, kind: str, key: str) -> Any:
    row = lock(cursor, kind, key)
    if row[2] or row[3]:
        raise ValueError("資料已作廢或封存，不能再編輯、回覆或審核")
    return row


def void(kind: str, key: str, employee: dict[str, Any]) -> dict[str, str]:
    key = user_input._text(key, "單號／編號", 50)
    try:
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            row = lock(cursor, kind, key)
            if kind == "operations":
                require_campus(employee, row[5])
            if employee.get("department") != "資訊部" and row[1] != employee["employee_id"]:
                raise Forbidden("只有發表者及資訊部可作廢此資料")
            if row[3]:
                raise ValueError("此資料已永久封存")
            if not row[2]:
                if row[4] is None:
                    values = [key if kind == "announcements" else row[0]]
                    if kind != "operations":
                        values.append(row[1])
                    cursor.execute(f"lifecycle.{kind}.insert", *values)
                cursor.execute(f"lifecycle.{kind}.void", employee["employee_id"], key)
                if kind == "operations":
                    cursor.execute("operations.voided", key, employee["employee_id"])
            db.commit()
        return {"record_no": key, "status": "作廢"}
    except data.database.Error as exc:
        raise data.DatabaseUnavailable("作廢失敗，請重新整理確認狀態") from exc


def finalize(kind: str, key: str, action: str, employee_id: str, confirmed: bool) -> dict[str, str]:
    key = user_input._text(key, "單號／編號", 50)
    if action not in {"delete", "archive"} or confirmed is not True:
        raise ValueError("請明確確認永久刪除或封存作業")
    try:
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            row = lock(cursor, kind, key)
            if row[3]:
                raise ValueError("此資料已永久封存，不可再變更或刪除")
            if not row[2]:
                raise ValueError("僅已作廢資料可由管理員永久刪除或封存")
            if action == "archive":
                cursor.execute(f"lifecycle.{kind}.archive", employee_id, key)
            else:
                cursor.execute(f"lifecycle.{kind}.delete-state", key)
                if kind == "operations":
                    cursor.execute("operations.activities.delete", key)
                    cursor.execute("operations.delete", key)
                elif kind == "announcements":
                    cursor.execute("catalog.announcements.delete", key)
                else:
                    cursor.execute("crm.delete", key)
            db.commit()
        return {"record_no": key, "status": "已刪除" if action == "delete" else "已封存"}
    except data.database.Error as exc:
        raise data.DatabaseUnavailable("管理作業結果尚未確認，請重新整理後確認") from exc


def queue() -> list[dict[str, Any]]:
    items = []
    for row in data.operation_submissions():
        items.append({**row, "resource": "operations", "record_no": row["id"], "title": f'{row["category"]} · {row["campus"]}', "body": row.get("note", "")})
    for kind in ("announcements", "inquiries"):
        for row in data._fetch(f"lifecycle.{kind}.queue"):
            items.append({**row, "status": "作廢", "is_void": True, "category": "公告" if kind == "announcements" else "客戶諮詢", "activities": []})
    return items
