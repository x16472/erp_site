"""訪客需求與內部 CRM；SQL Server 存取一律透過既有 Go 查詢目錄。"""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Any

from . import domain as data
from . import input as user_input

CONTACT_DEPARTMENTS = {
    "訂單問題": ("營運部", "資訊部"),
    "帳務問題": ("財務部", "資訊部"),
    "服務協助": (), "其他問題": (), "無法分類": ("資訊部",),
}


def _dto(row: dict[str, Any]) -> dict[str, Any]:
    """明確輸出顯示欄位，不傳送防重雜湊或驗證資料。"""
    mapping = {"SheetNo": "sheet_no", "ContactName": "contact_name", "CompanyName": "company",
               "Topic": "topic", "Phone": "phone", "Email": "email", "Salutation": "salutation",
               "SocialPlatform": "social_platform", "SocialAccount": "social_account", "ContactPeriod": "contact_period",
               "Region": "region", "InquiryText": "message"}
    result = {target: row[source] for source, target in mapping.items() if source in row}
    for source, target in (("CreateTime", "created_at"),):
        if source in row:
            result[target] = data._json_value(row[source])
    return result


def submit(item: dict[str, Any]) -> dict[str, str]:
    """UUID4 單號搭配唯一限制、請求鎖與內容雜湊，重送回傳原受理結果。"""
    fingerprint = hashlib.sha256(json.dumps(item, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    for attempt in range(3):
        try:
            with data.connect(read_only=False, autocommit=False) as db:
                cursor = db.cursor()
                existing = cursor.execute("crm.request.lock", item["request_id"]).fetchone()
                if existing:
                    if existing[1] != fingerprint:
                        raise ValueError("CONFLICT:相同請求已送出不同內容，請重新建立諮詢。")
                    db.commit()
                    return {"sheet_no": existing[0], "status": "已受理"}
                sheet_no = str(uuid.uuid4())
                cursor.execute("crm.insert", sheet_no, item["request_id"], fingerprint,
                               *(item[field] for field in ("contact_name", "company", "salutation", "phone", "email",
                                  "social_platform", "social_account", "contact_period", "region", "topic", "message", "consent_version")))
                db.commit()
            return {"sheet_no": sheet_no, "status": "已受理"}
        except data.database.IntegrityError as exc:
            if attempt == 2:
                raise data.DatabaseUnavailable("受理編號建立失敗，請以原請求重試。") from exc
        except data.database.Error as exc:
            raise data.DatabaseUnavailable("諮詢結果尚未確認，請保留原表單重試。") from exc
    raise data.DatabaseUnavailable("諮詢暫時無法受理。")


def options() -> dict[str, Any]:
    """分類與線下聯繫分工，不提供指派或追蹤操作。"""
    return {"topics": list(user_input.CONTACT_TOPICS),
            "contact_departments": {topic: list(departments) for topic, departments in CONTACT_DEPARTMENTS.items()}}


def inquiries(page: int, search: str, topic: str = "") -> dict[str, Any]:
    """全體登入員工可依問題類別查閱接收資料。"""
    if page < 1 or page > 10000 or len(search) > 100 or (topic and topic not in user_input.CONTACT_TOPICS):
        raise ValueError("查詢條件不正確。")
    rows = data._fetch("crm.list", (topic, topic, search, search, search, search, (page - 1) * 30))
    total = int(rows[0]["TotalCount"]) if rows else 0
    return {"items": [_dto(row) for row in rows], "page": page, "page_size": 30, "total": total}


def detail(sheet_no: str) -> dict[str, Any]:
    """回傳客戶聯絡方式與原始需求，供人員自行電話或郵件聯繫。"""
    if not sheet_no or len(sheet_no) > 50:
        raise ValueError("諮詢單號不正確。")
    rows = data._fetch("crm.detail", (sheet_no,))
    if not rows:
        raise ValueError("找不到諮詢單。")
    result = _dto(rows[0])
    result["contact_departments"] = list(CONTACT_DEPARTMENTS.get(rows[0]["Topic"], ()))
    return result


def save(payload: dict[str, Any]) -> dict[str, str]:
    """員工建檔與資訊部更正沿用公開表單的欄位驗證。"""
    sheet_no = user_input._text(payload.get("sheet_no"), "諮詢單號", 50, False)
    item = user_input.validate_contact({**payload, "request_id": payload.get("request_id") or str(uuid.uuid4())})
    if not sheet_no:
        return submit(item)
    try:
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            if not cursor.execute("crm.edit.lock", sheet_no).fetchone():
                raise ValueError("找不到諮詢單")
            cursor.execute("crm.update", *(item[field] for field in (
                "contact_name", "company", "salutation", "phone", "email", "social_platform",
                "social_account", "contact_period", "region", "topic", "message")), sheet_no)
            db.commit()
        return {"sheet_no": sheet_no}
    except data.database.Error as exc:
        raise data.DatabaseUnavailable("諮詢資料儲存失敗") from exc


def delete(sheet_no: str) -> dict[str, str]:
    """刪除前確認單號仍存在，不變動公開表單的驗證流程。"""
    sheet_no = user_input._text(sheet_no, "諮詢單號", 50)
    try:
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            if not cursor.execute("crm.edit.lock", sheet_no).fetchone():
                raise ValueError("找不到諮詢單")
            cursor.execute("crm.delete", sheet_no)
            db.commit()
        return {"sheet_no": sheet_no}
    except data.database.Error as exc:
        raise data.DatabaseUnavailable("諮詢資料刪除失敗") from exc
