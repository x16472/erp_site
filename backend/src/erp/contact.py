"""公開諮詢的短效驗證與限流；不以瀏覽器內的答案當成可信驗證。"""

from __future__ import annotations

import secrets
import threading
import time
from typing import Any

LOCK = threading.Lock()
CHALLENGES: dict[str, dict[str, Any]] = {}
ATTEMPTS: dict[str, list[float]] = {}
TTL_SECONDS = 600


class ContactRateLimit(ValueError):
    """公開表單過於頻繁，應回傳 HTTP 429。"""


def _limit(address: str, kind: str, maximum: int) -> None:
    """在持鎖期間移除過期資料並限制每個實際連線來源的頻率。"""
    now = time.monotonic()
    for token in list(CHALLENGES):
        if now - CHALLENGES[token]["created"] > TTL_SECONDS:
            del CHALLENGES[token]
    for key in list(ATTEMPTS):
        ATTEMPTS[key] = [stamp for stamp in ATTEMPTS[key] if now - stamp < TTL_SECONDS]
        if not ATTEMPTS[key]:
            del ATTEMPTS[key]
    key = f"{kind}:{address}"
    attempts = ATTEMPTS.setdefault(key, [])
    if len(attempts) >= maximum or len(ATTEMPTS) > 10000 or len(CHALLENGES) >= 10000:
        raise ContactRateLimit("送出過於頻繁，請稍後再試。")
    attempts.append(now)


def challenge(address: str) -> dict[str, Any]:
    """後端產生四位數字碼與短效 Token，前端僅負責繪圖。"""
    with LOCK:
        _limit(address, "challenge", 120)
        code = f"{secrets.randbelow(10000):04d}"
        token = secrets.token_urlsafe(32)
        CHALLENGES[token] = {"created": time.monotonic(), "answer": code,
                             "address": address, "request_id": ""}
        return {"token": token, "code": code, "question": code, "expires_in": TTL_SECONDS}


def verify(payload: dict[str, Any], address: str, request_id: str) -> None:
    """驗證題目及來源；相同請求可重送，避免回應遺失後新增第二張單。（後端出題，前端畫圖）"""
    with LOCK:
        token = payload.get("token")
        entry = CHALLENGES.get(token) if isinstance(token, str) else None
        if not entry or entry["address"] != address or time.monotonic() - entry["created"] > TTL_SECONDS:
            raise ValueError("驗證已過期，請更新驗證題目。")
        answer = str(payload.get("answer", "")).strip()
        if time.monotonic() - entry["created"] < 2 or not answer.isascii() or not secrets.compare_digest(answer, entry["answer"]):
            raise ValueError("驗證答案不正確，或送出過快，請稍後再試。")
        if entry["request_id"] and entry["request_id"] != request_id:
            raise ValueError("此驗證已使用，請更新驗證題目。")
        entry["request_id"] = request_id


def limit_submission(address: str) -> None:
    """在讀取及驗證公開表單前限流，錯誤表單也計入頻率。"""
    with LOCK:
        _limit(address, "submit", 30)
