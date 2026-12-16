"""
salesforce_sync_service.py — Marketing Cloud WhatsApp → Salesforce CRM sync.

Python port of the standalone `whatsapp-mc-sync` Node service, folded into the
FastAPI backend and exposed under `/salesforce/...` (see salesforce_sync_routes).

What it does
------------
1. Authenticates to Salesforce with the JWT Bearer flow (Connected App consumer
   key + integration user + RSA private key)  -> access_token + instance_url.
2. Connects to the Marketing Cloud SFTP export drop, downloads the WhatsApp
   *tracking* ZIP exports, extracts + parses the tracking CSV(s).
3. Reduces the per-event rows to one best status per SendIdentifier
   (sent < delivered < read < failed, newest EventDateUTC wins on a tie) and
   upserts them onto `Chats__c` (keyed by MC_Integration_Key__c) so the CRM
   reflects WhatsApp delivery state.  `MC_Cloud__c = true` stops ChatsTrigger
   from re-sending.
4. Inbound WhatsApp messages are upserted through the org's Apex REST
   (`/services/apexrest/WhatsAppInbound/v1/upsert`) so Lead/Contact matching
   stays in Salesforce.

All configuration comes from `config.Settings` (env / .env) — no secrets here.
"""

from __future__ import annotations

import csv
import io
import logging
import os
import tempfile
import threading
import time
import zipfile
from datetime import datetime, timezone
from typing import Any, Optional

import jwt  # PyJWT
import paramiko
import requests

from config import Settings

log = logging.getLogger(__name__)

# One Settings read; env is process-stable for the app's lifetime.
_settings = Settings()

# ── Module state (mirrors the Node server's sync bookkeeping) ──────────────────
_sync_lock = threading.Lock()
_sync_state: dict[str, Any] = {
    "running": False,
    "running_since": None,   # epoch seconds
    "running_reason": None,
    "last_run": None,        # ISO string
    "last_error": None,
    "last_summary": None,
}

# Cached Salesforce token: {"access_token", "instance_url", "exp"}
_token_cache: dict[str, Any] = {}

STATUS_RANK = {"sent": 1, "delivered": 2, "read": 3, "failed": 4}


# ── Small helpers ──────────────────────────────────────────────────────────────

def _verify_tls() -> bool:
    """TLS verification for Salesforce calls. SF_TLS_INSECURE=true disables it
    (dev / corporate-proxy machines only)."""
    insecure = str(getattr(_settings, "SF_TLS_INSECURE", "") or "").lower() == "true"
    return not insecure


def _load_private_key() -> str:
    """Prefer the inline PEM (hosted secret), fall back to a key file path."""
    pem = getattr(_settings, "SF_JWT_PRIVATE_KEY", "") or ""
    if pem.strip():
        return pem.replace("\\n", "\n").strip()
    path = getattr(_settings, "SF_JWT_PRIVATE_KEY_PATH", "") or ""
    if path and os.path.exists(path):
        with open(path, "r", encoding="utf-8") as fh:
            return fh.read()
    raise RuntimeError(
        "No Salesforce JWT private key configured "
        "(set SF_JWT_PRIVATE_KEY or SF_JWT_PRIVATE_KEY_PATH)."
    )


def _clip(value: Any, max_len: int) -> Optional[str]:
    text = str(value if value is not None else "").strip()
    if not text:
        return None
    return text[:max_len] if len(text) > max_len else text


def _parse_event_date(raw: Any) -> Optional[datetime]:
    if not raw:
        return None
    for fmt in ("%m/%d/%Y %I:%M:%S %p", "%Y-%m-%dT%H:%M:%S.%fZ",
                "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(str(raw).strip(), fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def _normalize_status(raw: Any) -> str:
    v = str(raw or "").strip().lower()
    if v == "sent":
        return "sent"
    if v == "delivered":
        return "delivered"
    if v == "read":
        return "read"
    if v in ("failed", "notsent"):
        return "failed"
    return ""


def _escape_html(value: Any) -> str:
    return (
        str(value)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&#39;")
    )


def _build_campaign_message(template_name: Any) -> str:
    safe_template = str(template_name or "").strip() or "template"
    safe_language = "en"
    return (
        f'<div data-wa-campaign="true" data-template="{_escape_html(safe_template)}" '
        f'data-language="{safe_language}">'
        f"<strong>Campaign template</strong><br/>"
        f"{_escape_html(safe_template)}"
        f"<br/><span>Language: {safe_language}</span></div>"
    )


def _campaign_chat_name(message_body: Any) -> Optional[str]:
    import re
    text = re.sub(r"<[^>]+>", " ", str(message_body or ""))
    text = re.sub(r"\s+", " ", text).strip()
    return _clip(text or "Campaign", 80)


def _parent_fields(contact_key: Any) -> dict:
    key = str(contact_key or "").strip()
    if key.startswith("00Q"):
        return {"Lead__c": key}
    if key.startswith("003"):
        return {"Contact__c": key}
    return {}


def _is_tracking_csv(name: str) -> bool:
    n = name.lower()
    return n.endswith(".csv") and "tracking" in n and "inbound" not in n


# ── Salesforce auth (JWT Bearer flow) ──────────────────────────────────────────

def get_access_token(force: bool = False) -> dict:
    """Return {access_token, instance_url}. Cached until ~2 min before expiry."""
    now = time.time()
    if not force and _token_cache.get("access_token") and _token_cache.get("exp", 0) > now:
        return _token_cache

    client_id = getattr(_settings, "SF_JWT_CLIENT_ID", "") or ""
    username = getattr(_settings, "SF_USERNAME", "") or ""
    login_url = (getattr(_settings, "SF_JWT_LOGIN_URL", "")
                 or "https://login.salesforce.com").rstrip("/")
    audience = getattr(_settings, "SF_JWT_AUDIENCE", "") or login_url

    if not client_id:
        raise RuntimeError("Missing SF_JWT_CLIENT_ID (Connected App Consumer Key)")
    if not username:
        raise RuntimeError("Missing SF_USERNAME (integration user username)")

    assertion = jwt.encode(
        {
            "iss": client_id,
            "sub": username,
            "aud": audience,
            "exp": int(now) + 3 * 60,
        },
        _load_private_key(),
        algorithm="RS256",
    )

    resp = requests.post(
        f"{login_url}/services/oauth2/token",
        data={
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=_settings.SALESFORCE_TIMEOUT,
        verify=_verify_tls(),
    )
    if resp.status_code < 200 or resp.status_code >= 300:
        raise RuntimeError(f"Token request failed ({resp.status_code}): {resp.text}")
    data = resp.json()
    if not data.get("access_token"):
        raise RuntimeError(f"Token response missing access_token: {data}")

    _token_cache.update(
        access_token=data["access_token"],
        instance_url=data.get("instance_url", "").rstrip("/"),
        # JWT assertion lived 3 min; cache the token a touch under that.
        exp=now + 150,
    )
    return _token_cache


def test_connection() -> dict:
    """Describe Chats__c as a lightweight auth + object-access health check."""
    auth = get_access_token()
    api = _settings.SF_SYNC_API_VERSION
    url = f"{auth['instance_url']}/services/data/{api}/sobjects/Chats__c/describe"
    resp = requests.get(
        url,
        headers={"Authorization": f"Bearer {auth['access_token']}", "Accept": "application/json"},
        timeout=_settings.SALESFORCE_TIMEOUT,
        verify=_verify_tls(),
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Describe failed ({resp.status_code}): {resp.text}")
    j = resp.json()
    fields = j.get("fields", []) if isinstance(j, dict) else []
    return {
        "connected": True,
        "instance_url": auth["instance_url"],
        "object": j.get("name"),
        "label": j.get("label"),
        "field_count": len(fields),
        "has_mc_integration_key": any(f.get("name") == "MC_Integration_Key__c" for f in fields),
    }


# ── Upserts ────────────────────────────────────────────────────────────────────

def _chunk(items: list, size: int):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def upsert_tracking_chats(records: list[dict]) -> list[dict]:
    """Upsert outbound tracking rows onto Chats__c by MC_Integration_Key__c.
    Returns per-record results in the same order as `records`."""
    if not records:
        return []
    auth = get_access_token()
    api = _settings.SF_SYNC_API_VERSION
    url = (f"{auth['instance_url']}/services/data/{api}"
           f"/composite/sobjects/Chats__c/MC_Integration_Key__c")
    headers = {
        "Authorization": f"Bearer {auth['access_token']}",
        "Content-Type": "application/json",
    }
    results: list[dict] = []
    for batch in _chunk(records, 200):
        resp = requests.patch(
            url,
            json={"allOrNone": False, "records": batch},
            headers=headers,
            timeout=_settings.SALESFORCE_TIMEOUT,
            verify=_verify_tls(),
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"Tracking upsert failed ({resp.status_code}): {resp.text}")
        body = resp.json()
        if isinstance(body, list):
            results.extend(body)
    return results


def upsert_inbound_chat(row: dict) -> Optional[dict]:
    """Upsert one inbound WhatsApp message through Apex REST so Lead/Contact
    identification stays in Salesforce (same contract as WhatsAppWebhook)."""
    import json as _json

    mo_log_id = row.get("ChatMessagingMOLogId") or row.get("chatMessagingMOLogId") or ""
    integration_key = f"IN:{mo_log_id}"

    raw_md = row.get("MessageData", row.get("messageData", {}))
    if isinstance(raw_md, str):
        try:
            message_data = _json.loads(raw_md or "{}")
        except ValueError:
            raise RuntimeError(f"Invalid MessageData JSON for {integration_key}")
    else:
        message_data = raw_md or {}

    message_body = message_data.get("Body", "") if isinstance(message_data, dict) else ""
    if not message_body:
        return {"skipped": True, "message": "empty body", "integrationKey": integration_key}

    auth = get_access_token()
    payload = {
        "mobileNumber": row.get("MobileNumber") or row.get("mobileNumber") or "",
        "messageBody": message_body,
        "messageType": row.get("MessageType") or row.get("messageType") or "text",
        "channelId": str(row.get("ChannelId") or row.get("channelId") or ""),
        "integrationKey": integration_key,
        "mcSendIdentifier": row.get("MC_Send_Identifier") or row.get("JobId") or None,
        "messageReceivedAt": _iso(row.get("DateCreatedUTC") or row.get("dateCreatedUTC")),
        "isButtonReply": "button" in str(row.get("MessageType") or "").lower(),
    }
    url = f"{auth['instance_url']}/services/apexrest/WhatsAppInbound/v1/upsert"
    resp = requests.post(
        url,
        json=payload,
        headers={"Authorization": f"Bearer {auth['access_token']}", "Content-Type": "application/json"},
        timeout=_settings.SALESFORCE_TIMEOUT,
        verify=_verify_tls(),
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Inbound upsert failed ({resp.status_code}): {resp.text}")
    return resp.json() if resp.content else {}


def upsert_inbound_chats(rows: list[dict]) -> dict:
    processed, skipped, failed = 0, 0, 0
    errors: list[str] = []
    for row in rows or []:
        try:
            res = upsert_inbound_chat(row)
            if res and res.get("skipped"):
                skipped += 1
            else:
                processed += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            errors.append(str(exc))
    return {"processed": processed, "skipped": skipped, "failed": failed,
            "total": len(rows or []), "errors": errors[:20]}


def _iso(raw: Any) -> Optional[str]:
    dt = _parse_event_date(raw)
    return dt.isoformat() if dt else None


# ── Tracking CSV → records ──────────────────────────────────────────────────────

def _reduce_tracking_rows(rows: list[dict]) -> list[dict]:
    by_send: dict[str, dict] = {}
    for row in rows:
        send_id = str(row.get("SendIdentifier") or "").strip()
        status = _normalize_status(row.get("Status"))
        if not send_id or not status:
            continue
        event_at = _parse_event_date(row.get("EventDateUTC"))
        current = by_send.get(send_id)
        rank = STATUS_RANK.get(status, 0)
        if current is None:
            by_send[send_id] = {"sendId": send_id, "status": status, "rank": rank,
                                "eventAt": event_at, "row": row}
            continue
        is_newer = event_at and (current["eventAt"] is None or event_at >= current["eventAt"])
        if rank > current["rank"] or (rank == current["rank"] and is_newer):
            by_send[send_id] = {"sendId": send_id, "status": status, "rank": rank,
                                "eventAt": event_at, "row": row}
    return list(by_send.values())


def _to_tracking_record(item: dict, include_parent: bool = True) -> dict:
    row = item["row"]
    activity = str(row.get("ActivityName") or "").strip()
    reason = str(row.get("Reason") or "").strip()
    message_body = _build_campaign_message(activity)
    record = {
        "attributes": {"type": "Chats__c"},
        "MC_Integration_Key__c": f"TR:{item['sendId']}",
        "Name": _campaign_chat_name(message_body),
        "Message__c": message_body,
        "Send__c": True,
        "Response__c": False,
        "MC_Cloud__c": True,
        "Delivery_Status__c": item["status"],
        "Delivery_Error__c": _clip(reason, 255) if item["status"] == "failed" else None,
        "Delivery_Updated__c": item["eventAt"].isoformat() if item["eventAt"] else None,
        "Mark_as_Read__c": item["status"] == "read",
        "Viewed_Date__c": _clip(row.get("EventDateUTC"), 255) if item["status"] == "read" else None,
        "MC_Send_Identifier__c": item["sendId"],
        "MC_Channel_ID__c": _clip(row.get("ChannelID") or row.get("ChannelId"), 100),
    }
    if include_parent:
        record.update(_parent_fields(row.get("ContactKey")))
    return record


def _result_error_text(result: dict) -> str:
    errs = (result or {}).get("errors") or []
    return "; ".join(str(e.get("message") or e.get("statusCode") or "") for e in errs)


def _process_tracking_csv(csv_bytes: bytes) -> dict:
    text = csv_bytes.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    rows = [ {(k.strip() if k else k): (v.strip() if isinstance(v, str) else v)
              for k, v in r.items()} for r in reader ]
    sends = _reduce_tracking_rows(rows)

    records = [_to_tracking_record(s) for s in sends]
    results = upsert_tracking_chats(records)

    success, failed = 0, 0
    retry_indexes: list[int] = []
    for idx, result in enumerate(results):
        if result and result.get("success"):
            success += 1
            continue
        detail = _result_error_text(result)
        if "converted" in detail.lower():
            retry_indexes.append(idx)
            continue
        failed += 1
        log.error("  FAIL TR:%s: %s", sends[idx].get("sendId"), detail)

    if retry_indexes:
        retry_records = [_to_tracking_record(sends[i], include_parent=False) for i in retry_indexes]
        retried = upsert_tracking_chats(retry_records)
        for j, result in enumerate(retried):
            if result and result.get("success"):
                success += 1
            else:
                failed += 1
                log.error("  FAIL TR:%s: %s", sends[retry_indexes[j]].get("sendId"),
                          _result_error_text(result))

    skipped = sum(
        1 for r in rows
        if not str(r.get("SendIdentifier") or "").strip() or not _normalize_status(r.get("Status"))
    )
    return {"success": success, "skipped": skipped, "failed": failed,
            "total": len(rows), "sends": len(sends)}


def _process_zip_bytes(zip_bytes: bytes, zip_name: str) -> dict:
    summary = {"success": 0, "skipped": 0, "failed": 0, "total": 0, "csvCount": 0}
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        tracking_names = [n for n in zf.namelist() if _is_tracking_csv(os.path.basename(n))]
        if not tracking_names:
            raise RuntimeError(f"No tracking CSV found inside {zip_name}")
        summary["csvCount"] = len(tracking_names)
        for name in tracking_names:
            part = _process_tracking_csv(zf.read(name))
            summary["success"] += part["success"]
            summary["skipped"] += part["skipped"]
            summary["failed"] += part["failed"]
            summary["total"] += part["total"]
    return summary


# ── SFTP sync orchestration ─────────────────────────────────────────────────────

def _sftp_connect():
    host = getattr(_settings, "MC_SFTP_HOST", "") or ""
    if not host:
        raise RuntimeError("Missing MC_SFTP_HOST")
    port = int(getattr(_settings, "MC_SFTP_PORT", 22) or 22)
    transport = paramiko.Transport((host, port))
    transport.banner_timeout = 60
    transport.connect(
        username=getattr(_settings, "MC_SFTP_USERNAME", "") or "",
        password=getattr(_settings, "MC_SFTP_PASSWORD", "") or "",
    )
    return transport, paramiko.SFTPClient.from_transport(transport)


def run_sync(reason: str = "manual") -> dict:
    """Full MC → Salesforce tracking sync. Blocking; run in a thread.

    Guards against concurrent runs with a lock + stale-lock timeout, mirroring
    the Node server. Returns a summary dict and records it in module state.
    """
    max_lock_ms = int(getattr(_settings, "SYNC_LOCK_MAX_MS", 10 * 60 * 1000))

    with _sync_lock:
        if _sync_state["running"]:
            age_ms = (time.time() - (_sync_state["running_since"] or time.time())) * 1000
            if age_ms <= max_lock_ms:
                return {"skipped": True, "running": True, "ageMs": int(age_ms)}
            log.warning("Clearing stale sync lock (age=%dms)", int(age_ms))
        _sync_state.update(running=True, running_since=time.time(),
                           running_reason=reason, last_error=None)

    log.info("🔄 Salesforce MC sync starting (%s)...", reason)
    remote_dir = getattr(_settings, "MC_SFTP_REMOTE_DIR", "") or "/Export"
    transport = sftp = None
    totals = {"zips": 0, "success": 0, "skipped": 0, "failed": 0, "total": 0}
    try:
        # 1. Auth (fail fast before opening SFTP).
        get_access_token(force=True)

        # 2. Connect SFTP.
        transport, sftp = _sftp_connect()

        # 3. List ZIPs.
        entries = sftp.listdir_attr(remote_dir)
        zip_files = [e.filename for e in entries if e.filename.lower().endswith(".zip")]
        if not zip_files:
            log.info("   No ZIP files in %s", remote_dir)
            _finish_sync(ok=True, summary={**totals, "note": "no zips"})
            return _sync_state["last_summary"]

        remote_processed = remote_dir.rstrip("/") + "/processed"
        try:
            sftp.stat(remote_processed)
        except IOError:
            try:
                sftp.mkdir(remote_processed)
            except IOError as exc:
                log.warning("   Could not create %s: %s", remote_processed, exc)

        for name in zip_files:
            remote_path = remote_dir.rstrip("/") + "/" + name
            try:
                with sftp.open(remote_path, "rb") as fh:
                    fh.prefetch()
                    zip_bytes = fh.read()
                summary = _process_zip_bytes(zip_bytes, name)
                totals["zips"] += 1
                for k in ("success", "skipped", "failed", "total"):
                    totals[k] += summary[k]
                # Archive on SFTP so we don't re-download forever.
                try:
                    sftp.rename(remote_path, remote_processed + "/" + name)
                except IOError as exc:
                    log.warning("   Remote archive skipped for %s: %s", name, exc)
                log.info("   OK %s | total=%d success=%d skipped=%d failed=%d",
                         name, summary["total"], summary["success"],
                         summary["skipped"], summary["failed"])
            except Exception as exc:  # noqa: BLE001 — isolate per-zip failures
                log.error("   ZIP FAILED %s: %s", name, exc)

        _finish_sync(ok=True, summary=totals)
        return _sync_state["last_summary"]
    except Exception as exc:  # noqa: BLE001
        log.error("Sync failed: %s", exc, exc_info=True)
        _finish_sync(ok=False, error=str(exc), summary=totals)
        raise
    finally:
        try:
            if sftp:
                sftp.close()
            if transport:
                transport.close()
        except Exception:  # noqa: BLE001
            pass


def _finish_sync(ok: bool, summary: dict, error: Optional[str] = None) -> None:
    with _sync_lock:
        _sync_state.update(
            running=False,
            running_since=None,
            running_reason=None,
            last_run=datetime.now(timezone.utc).isoformat() if ok else _sync_state["last_run"],
            last_error=error,
            last_summary={"ok": ok, "error": error, **summary},
        )


def sync_status() -> dict:
    running_since = _sync_state["running_since"]
    return {
        "running": _sync_state["running"],
        "runningSince": (datetime.fromtimestamp(running_since, timezone.utc).isoformat()
                         if running_since else None),
        "runningReason": _sync_state["running_reason"],
        "lockAgeMs": int((time.time() - running_since) * 1000) if running_since else None,
        "lastRun": _sync_state["last_run"],
        "lastError": _sync_state["last_error"],
        "lastSummary": _sync_state["last_summary"],
    }


def config_status() -> dict:
    """Non-secret view of whether the sync is configured on this instance."""
    def has(name: str) -> bool:
        return bool(getattr(_settings, name, "") or "")
    return {
        "service": "salesforce-mc-sync",
        "salesforce": {
            "client_id_set": has("SF_JWT_CLIENT_ID"),
            "username_set": has("SF_USERNAME"),
            "private_key_set": has("SF_JWT_PRIVATE_KEY") or has("SF_JWT_PRIVATE_KEY_PATH"),
            "login_url": getattr(_settings, "SF_JWT_LOGIN_URL", "") or "https://login.salesforce.com",
            "api_version": _settings.SF_SYNC_API_VERSION,
        },
        "sftp": {
            "host_set": has("MC_SFTP_HOST"),
            "username_set": has("MC_SFTP_USERNAME"),
            "password_set": has("MC_SFTP_PASSWORD"),
            "remote_dir": getattr(_settings, "MC_SFTP_REMOTE_DIR", "") or "/Export",
        },
        **sync_status(),
    }
