"""
sse_broadcaster.py — single shared poller for WhatsApp real-time updates.

Previously every open SSE connection ran its own `while True` loop that opened a
database connection and queried `whatsapp_messages` every ~2 seconds. That made
DB load — and therefore Neon network-transfer (egress) and compute time — scale
with the number of connected browsers.

This module replaces that with ONE poller per app instance: it reads new message
rows once per interval and fans each out to every subscribed connection through
in-process asyncio queues. DB reads are now O(1) per instance instead of
O(connected clients). The poller starts lazily on the first subscriber and stops
on the last, so when nobody is watching the inbox the compute can autosuspend.

Note: the fan-out is in-process only. If the app runs on multiple instances,
each runs its own poller (O(instances), still far below O(clients)). A
cross-instance fan-out would layer Redis pub/sub on top if ever needed.
"""

import asyncio
import logging
import os
from typing import Any, Dict, List, Optional, Set, Tuple

log = logging.getLogger(__name__)

# How often the shared poller checks the database for new messages. Raised from
# the old per-client 2s to 3s by default; tune via env without a redeploy.
POLL_INTERVAL_SECONDS = float(os.getenv("WA_SSE_POLL_SECONDS", "3"))

# Bound each subscriber queue so one slow/stuck client can't grow memory without
# limit. On overflow we drop events for that client — the UI reloads via REST.
SUBSCRIBER_QUEUE_MAXSIZE = int(os.getenv("WA_SSE_QUEUE_MAXSIZE", "1000"))


class WhatsAppMessageBroadcaster:
    """Shared poller + in-process fan-out for new whatsapp_messages rows."""

    def __init__(self) -> None:
        self._subscribers: Set["asyncio.Queue[Dict[str, Any]]"] = set()
        self._task: Optional[asyncio.Task] = None
        self._last_id: int = 0
        self._lock = asyncio.Lock()

    async def subscribe(self) -> "asyncio.Queue[Dict[str, Any]]":
        """Register a new connection and (lazily) start the shared poller."""
        queue: "asyncio.Queue[Dict[str, Any]]" = asyncio.Queue(maxsize=SUBSCRIBER_QUEUE_MAXSIZE)
        async with self._lock:
            self._subscribers.add(queue)
            if self._task is None or self._task.done():
                # Baseline at the current latest id so subscribers only receive
                # messages created from now on (history loads via REST).
                self._last_id = await asyncio.to_thread(self._fetch_max_id)
                self._task = asyncio.create_task(self._run())
                log.info(
                    "🔊 WhatsApp SSE poller started (interval=%.1fs, last_id=%d)",
                    POLL_INTERVAL_SECONDS, self._last_id,
                )
        return queue

    async def unsubscribe(self, queue: "asyncio.Queue[Dict[str, Any]]") -> None:
        """Deregister a connection; stop the poller when the last one leaves."""
        async with self._lock:
            self._subscribers.discard(queue)
            if not self._subscribers and self._task is not None:
                self._task.cancel()
                self._task = None
                log.info("🔇 WhatsApp SSE poller stopped (no subscribers)")

    # ── DB access (run in a worker thread so the event loop isn't blocked) ────
    def _fetch_max_id(self) -> int:
        from database.connection import get_db_connection
        try:
            with get_db_connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT MAX(id) FROM whatsapp_messages")
                    val = cur.fetchone()[0]
                    return int(val) if val is not None else 0
        except Exception:
            log.exception("SSE poller: failed to read initial MAX(id)")
            return 0

    def _fetch_new(self, last_id: int) -> List[Tuple]:
        from database.connection import get_db_connection
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, prospect_id, direction, body, created_at "
                    "FROM whatsapp_messages WHERE id > %s ORDER BY id ASC",
                    (last_id,),
                )
                return cur.fetchall()

    # ── Poll loop ─────────────────────────────────────────────────────────────
    async def _run(self) -> None:
        while True:
            try:
                rows = await asyncio.to_thread(self._fetch_new, self._last_id)
                for row in rows:
                    msg_id, prospect_id, direction, body, created_at = row
                    self._last_id = max(self._last_id, msg_id)
                    payload: Dict[str, Any] = {
                        "id": msg_id,
                        "prospect_id": prospect_id,
                        "direction": direction,
                        "body": body or "",
                        "created_at": str(created_at),
                    }
                    for queue in list(self._subscribers):
                        try:
                            queue.put_nowait(payload)
                        except asyncio.QueueFull:
                            # Backed-up client: drop; it will reload via REST.
                            pass
            except asyncio.CancelledError:
                raise
            except Exception:
                log.exception("SSE poller tick failed")
            await asyncio.sleep(POLL_INTERVAL_SECONDS)


# Module-level singleton shared by every /whatsapp/stream connection.
broadcaster = WhatsAppMessageBroadcaster()
