const http = require("http");
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const { runSync } = require("./syncService");

const PORT = Number(process.env.PORT || 3000);
const SYNC_INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS || 15 * 60 * 1000);
// If a sync hangs (e.g. SFTP), clear the lock after this so later runs can proceed.
const SYNC_LOCK_MAX_MS = Number(process.env.SYNC_LOCK_MAX_MS || 10 * 60 * 1000);
const SYNC_TIMEOUT_MS = Number(process.env.SYNC_TIMEOUT_MS || 8 * 60 * 1000);

let lastRun = null;
let lastError = null;
let running = false;
let runningSince = null;
let runningReason = null;

function lockAgeMs() {
    return runningSince ? Date.now() - runningSince : null;
}

function isLockStale() {
    const age = lockAgeMs();
    return running && age != null && age > SYNC_LOCK_MAX_MS;
}

function withTimeout(promise, ms, label) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(
            () => reject(new Error(`${label} timed out after ${ms}ms`)),
            ms
        );
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function triggerSync(reason) {
    if (running && !isLockStale()) {
        console.log(`Sync already running; skip (${reason}) age=${lockAgeMs()}ms`);
        return { skipped: true, running: true, runningSince, ageMs: lockAgeMs() };
    }

    if (isLockStale()) {
        console.warn(
            `Clearing stale sync lock (reason=${runningReason}, age=${lockAgeMs()}ms)`
        );
    }

    running = true;
    runningSince = Date.now();
    runningReason = reason;
    lastError = null;
    console.log(`Starting sync (${reason})...`);

    try {
        await withTimeout(runSync(), SYNC_TIMEOUT_MS, "Sync");
        lastRun = new Date().toISOString();
        console.log(`Sync finished at ${lastRun}`);
        return { ok: true, lastRun };
    } catch (err) {
        lastError = err.message || String(err);
        console.error(`Sync failed: ${lastError}`);
        return { ok: false, error: lastError };
    } finally {
        running = false;
        runningSince = null;
        runningReason = null;
    }
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
            JSON.stringify({
                service: "whatsapp-mc-sync",
                status: "ok",
                running,
                runningSince,
                runningReason,
                lockAgeMs: lockAgeMs(),
                lastRun,
                lastError,
                intervalMs: SYNC_INTERVAL_MS
            })
        );
        return;
    }

    if ((req.method === "GET" || req.method === "POST") && url.pathname === "/sync") {
        const secret = process.env.SYNC_TRIGGER_SECRET;
        // cron-job.org fetches the URL with GET and cannot send the secret header.
        if (secret && req.method !== "GET") {
            const provided = req.headers["x-sync-secret"] || url.searchParams.get("secret");
            if (provided !== secret) {
                res.writeHead(401, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: "Unauthorized" }));
                return;
            }
        }

        // Accept immediately so keep-awake / cron is not blocked by long SFTP+SF work.
        res.writeHead(202, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ accepted: true, startedAt: new Date().toISOString() }));

        triggerSync("http").catch((err) => {
            console.error(`Background sync failed: ${err.message || err}`);
        });
        return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
    console.log(`WhatsApp MC Sync listening on :${PORT}`);
    if (process.env.SYNC_ON_START === "true") {
        triggerSync("startup").catch((err) => {
            console.error(`Startup sync failed: ${err.message || err}`);
        });
    }
    if (SYNC_INTERVAL_MS > 0) {
        setInterval(() => {
            triggerSync("interval").catch((err) => {
                console.error(`Interval sync failed: ${err.message || err}`);
            });
        }, SYNC_INTERVAL_MS);
        console.log(`Scheduled sync every ${SYNC_INTERVAL_MS}ms`);
    }
});
