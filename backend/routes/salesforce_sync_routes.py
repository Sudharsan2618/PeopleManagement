"""
salesforce_sync_routes.py — Marketing Cloud WhatsApp → Salesforce sync APIs.

All routes live under `/salesforce/...` (same prefix as salesforce_routes; FastAPI
merges routers sharing a prefix). This is the FastAPI surface for
services.salesforce_sync_service (the port of the standalone whatsapp-mc-sync
Node service).

Endpoints
  GET  /salesforce/sync/health    non-secret config + last-run status
  GET  /salesforce/sync/status    live running / last run / last error
  POST /salesforce/sync           trigger a full MC->SF sync (runs in background)
  POST /salesforce/auth/test      JWT auth + describe Chats__c (connection check)
  POST /salesforce/tracking/upsert  upsert outbound tracking records -> Chats__c
  POST /salesforce/inbound/upsert   upsert inbound WhatsApp message(s) via Apex REST
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Body, Header, HTTPException, Query

from config import Settings
from services import salesforce_sync_service as sync_svc

log = logging.getLogger(__name__)

router = APIRouter(prefix="/salesforce", tags=["salesforce-sync"])
_settings = Settings()


@router.get("/sync/health")
def sync_health():
    """Confirms whether the MC->Salesforce sync is configured on this instance
    (booleans only, no secret values) plus the last-run status."""
    return sync_svc.config_status()


@router.get("/sync/status")
def get_sync_status():
    """Live sync state: running flag, last run time, last error, last summary."""
    return sync_svc.sync_status()


@router.post("/sync")
async def trigger_sync(
    x_sync_secret: Optional[str] = Header(default=None),
    secret: Optional[str] = Query(default=None),
):
    """Trigger a full sync. Accepts immediately (202-style) and runs the blocking
    SFTP + upsert work in a background thread, so cron / keep-awake isn't held.

    If SYNC_TRIGGER_SECRET is configured, the caller must pass it via the
    `X-Sync-Secret` header or `?secret=` query param.
    """
    configured = getattr(_settings, "SYNC_TRIGGER_SECRET", "") or ""
    if configured and (x_sync_secret or secret) != configured:
        raise HTTPException(status_code=401, detail="Unauthorized")

    status = sync_svc.sync_status()
    if status["running"]:
        return {"accepted": False, "running": True,
                "message": "Sync already running", "status": status}

    task = asyncio.create_task(asyncio.to_thread(sync_svc.run_sync, "http"))
    # run_sync re-raises on failure (handy for direct callers) but already logs
    # and records last_error; retrieve the exception here so the background task
    # doesn't emit an "exception never retrieved" warning.
    def _drain(t: asyncio.Task):
        if not t.cancelled():
            t.exception()
    task.add_done_callback(_drain)
    return {"accepted": True, "startedAt": datetime.now(timezone.utc).isoformat()}


@router.post("/auth/test")
def auth_test():
    """Authenticate with Salesforce (JWT) and describe Chats__c as a health check."""
    try:
        return sync_svc.test_connection()
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(e))


@router.post("/tracking/upsert")
def tracking_upsert(records: list[dict] = Body(..., embed=True)):
    """Upsert prepared outbound tracking records onto Chats__c by
    MC_Integration_Key__c. Returns the per-record Salesforce composite results."""
    if not records:
        raise HTTPException(status_code=400, detail="records is required")
    try:
        results = sync_svc.upsert_tracking_chats(records)
        ok = sum(1 for r in results if r and r.get("success"))
        return {"total": len(results), "success": ok,
                "failed": len(results) - ok, "results": results}
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(e))


@router.post("/inbound/upsert")
def inbound_upsert(
    rows: Optional[list[dict]] = Body(default=None, embed=True),
    row: Optional[dict] = Body(default=None, embed=True),
):
    """Upsert inbound WhatsApp message(s) through the org's Apex REST
    (`WhatsAppInbound/v1/upsert`). Accepts a single `row` or a list of `rows`."""
    batch = rows if rows is not None else ([row] if row else None)
    if not batch:
        raise HTTPException(status_code=400, detail="rows or row is required")
    try:
        return sync_svc.upsert_inbound_chats(batch)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=str(e))
