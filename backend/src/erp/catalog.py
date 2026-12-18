"""公告與商品維護；資料庫操作透過 Go 的固定查詢目錄。"""

from __future__ import annotations

import re
import uuid
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from . import domain as data
from . import input as user_input

IMAGE_ROOT = data.PROJECT_ROOT / "data" / "product-images"
RESOURCES = {"announcements", "categories", "products"}


def resource(value: str) -> str:
    """限制查詢代碼只能來自固定資源。"""
    if value not in RESOURCES:
        raise ValueError("維護項目不正確")
    return value


def records(kind: str, public: bool = False, admin: bool = False) -> list[dict[str, Any]]:
    """公開查詢只提供已發布且分類啟用的資料。"""
    mode = "public" if public else "admin" if admin and kind == "announcements" else "list"
    return data._fetch(f"catalog.{resource(kind)}.{mode}")


def validate(kind: str, payload: dict[str, Any]) -> dict[str, Any]:
    """驗證各主檔欄位；編號由伺服器建立且不可修改。"""
    resource(kind)
    text = user_input._text
    item = {"no": text(payload.get("no"), "編號", 50, False)}
    item["title"] = text(payload.get("title"), "標題／名稱", 250 if kind != "categories" else 50)
    item["remark"] = text(payload.get("remark"), "備註", 250, False)
    if not isinstance(payload.get("is_active"), bool):
        raise ValueError("請指定是否發布／啟用")
    item["is_active"] = payload["is_active"]
    if kind != "categories":
        item["body"] = text(payload.get("body"), "內文／商品說明", 20000)
    if kind == "products":
        item["category_no"] = text(payload.get("category_no"), "商品分類", 50)
        try:
            price = Decimal(str(payload.get("price", "")))
            if not price.is_finite() or price < 0 or price >= Decimal("100000000000000") or price.as_tuple().exponent < -4:
                raise ValueError("商品價格必須為非負數，最多四位小數")
            item["price"] = str(price)
        except (InvalidOperation, TypeError) as exc:
            raise ValueError("商品價格不正確") from exc
    return item


def save(kind: str, payload: dict[str, Any], employee_id: str = "") -> dict[str, Any]:
    """以交易儲存主檔，圖片先用隨機檔名避免覆蓋既有商品圖片。"""
    item = validate(kind, payload)
    creating = not item["no"]
    if creating:
        item["no"] = uuid.uuid4().hex.upper()
    image_path: Path | None = None
    try:
        image = None
        if kind == "products":
            try:
                image = user_input.validate_staff_photo(payload.get("image"))
            except user_input.InputError as exc:
                raise ValueError(str(exc).replace("員工照片", "商品圖片")) from exc
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            if kind == "announcements" and not creating:
                from . import lifecycle
                lifecycle.require_active(cursor, kind, item["no"])
            old = None if creating else cursor.execute(f"catalog.{kind}.lock", item["no"]).fetchone()
            if not creating and not old:
                raise ValueError("資料已不存在，請重新整理")
            values = [item["title"]]
            if kind != "categories":
                values.append(item["body"])
            if kind == "products":
                category = cursor.execute("catalog.categories.lock", item["category_no"]).fetchone()
                if not category or not category[1]:
                    raise ValueError("請選擇啟用中的商品分類")
                image_name = old[1] if old else ""
                if image:
                    IMAGE_ROOT.mkdir(parents=True, exist_ok=True)
                    image_name = f"{uuid.uuid4().hex}.{image['extension']}"
                    image_path = IMAGE_ROOT / image_name
                    image_path.write_bytes(image["content"])
                values.extend([item["category_no"], item["price"], image_name])
            values.extend([item["is_active"], item["remark"]])
            if creating:
                cursor.execute(f"catalog.{kind}.insert", item["no"], *values)
                if kind == "announcements":
                    cursor.execute("lifecycle.announcements.insert", item["no"], employee_id or None)
            else:
                cursor.execute(f"catalog.{kind}.update", *values, item["no"])
            db.commit()
        return {"no": item["no"]}
    except data.database.Error as exc:
        if image_path:
            image_path.unlink(missing_ok=True)
        raise data.DatabaseUnavailable("維護資料儲存失敗，請確認資料表已建置") from exc
    except (OSError, ValueError):
        if image_path:
            image_path.unlink(missing_ok=True)
        raise


def delete(kind: str, no: str) -> dict[str, str]:
    """分類仍有商品時禁止刪除，避免連帶刪除商品。"""
    resource(kind)
    if kind == "announcements":
        raise ValueError("公告須先作廢，再由管理員確認永久刪除或封存")
    no = user_input._text(no, "編號", 50)
    try:
        with data.connect(read_only=False, autocommit=False) as db:
            cursor = db.cursor()
            if not cursor.execute(f"catalog.{kind}.lock", no).fetchone():
                raise ValueError("資料已不存在，請重新整理")
            if kind == "categories" and cursor.execute("catalog.categories.used", no).fetchone():
                raise ValueError("此分類仍有商品，請先移動或刪除商品")
            cursor.execute(f"catalog.{kind}.delete", no)
            db.commit()
        return {"no": no}
    except data.database.Error as exc:
        raise data.DatabaseUnavailable("刪除失敗，請重新整理後再試") from exc


def image_file(name: str, employee: bool = False) -> Path | None:
    """未登入訪客只能讀取已發布商品正在使用的圖片。"""
    if not re.fullmatch(r"[a-f0-9]{32}\.(jpg|png|webp)", name):
        return None
    if not employee and not data._fetch("catalog.image.public", (name,)):
        return None
    target = IMAGE_ROOT / name
    return target if target.is_file() else None
