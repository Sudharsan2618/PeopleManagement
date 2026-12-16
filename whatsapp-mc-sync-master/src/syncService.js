const fs = require("fs");
const path = require("path");
const SftpClient = require("ssh2-sftp-client");
const AdmZip = require("adm-zip");
const { parse } = require("csv-parse/sync");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const { getSalesforceAccessToken } = require("../jwt-auth/src/salesforceAuth");
const { upsertTrackingChats } = require("./salesforceChatService");

const ROOT = path.resolve(__dirname, "..");
const DOWNLOADS_DIR = path.join(ROOT, "downloads");
const PROCESSED_DIR = path.join(ROOT, "processed");
const LOGS_DIR = path.join(ROOT, "logs");

function ensureDirs() {
    for (const dir of [DOWNLOADS_DIR, PROCESSED_DIR, LOGS_DIR]) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

function resolvePrivateKeyPath() {
    const configured = process.env.SF_PRIVATE_KEY_PATH;
    if (!configured) {
        return path.join(ROOT, "jwt-auth", "keys", "private.key");
    }
    return path.isAbsolute(configured)
        ? configured
        : path.resolve(ROOT, configured);
}

function getSftpOptions() {
    return {
        host: process.env.MC_SFTP_HOST,
        port: Number(process.env.MC_SFTP_PORT || 22),
        username: process.env.MC_SFTP_USERNAME,
        password: process.env.MC_SFTP_PASSWORD,
        readyTimeout: 60000,
        algorithms: {
            serverHostKey: [
                "ssh-rsa",
                "ssh-dss",
                "ecdsa-sha2-nistp256",
                "ecdsa-sha2-nistp384",
                "ecdsa-sha2-nistp521",
                "rsa-sha2-512",
                "rsa-sha2-256"
            ]
        }
    };
}

function appendLog(fileName, lines) {
    const logPath = path.join(LOGS_DIR, fileName);
    const stamp = new Date().toISOString();
    const body = (Array.isArray(lines) ? lines : [lines])
        .map((line) => `[${stamp}] ${line}`)
        .join("\n") + "\n";
    fs.appendFileSync(logPath, body, "utf8");
}

function isTrackingCsv(fileName) {
    const name = fileName.toLowerCase();
    return name.endsWith(".csv") && name.includes("tracking") && !name.includes("inbound");
}

function extractTrackingCsvFiles(zipPath, extractDir) {
    fs.mkdirSync(extractDir, { recursive: true });
    const zip = new AdmZip(zipPath);
    zip.extractAllTo(extractDir, true);

    const trackingFiles = [];
    const skipped = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(full);
            } else if (isTrackingCsv(entry.name)) {
                trackingFiles.push(full);
            } else if (entry.name.toLowerCase().endsWith(".csv")) {
                skipped.push(entry.name);
            }
        }
    };
    walk(extractDir);
    return { trackingFiles, skipped };
}

function parseInboundCsv(csvPath) {
    const content = fs.readFileSync(csvPath, "utf8");
    return parse(content, {
        columns: true,
        skip_empty_lines: true,
        relax_column_count: true,
        trim: true,
        bom: true
    });
}

const STATUS_RANK = {
    sent: 1,
    delivered: 2,
    read: 3,
    failed: 4
};

function normalizeTrackingStatus(raw) {
    const value = String(raw || "").trim().toLowerCase();
    if (value === "sent") return "sent";
    if (value === "delivered") return "delivered";
    if (value === "read") return "read";
    if (value === "failed" || value === "notsent") return "failed";
    return "";
}

function parseEventDate(raw) {
    if (!raw) return null;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
}

function clip(value, max) {
    const text = String(value || "").trim();
    if (!text) return null;
    return text.length > max ? text.slice(0, max) : text;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function buildCampaignMessage(templateName) {
    const safeTemplate = String(templateName || "").trim() || "template";
    const safeLanguage = "en";
    return (
        `<div data-wa-campaign="true" data-template="${escapeHtml(safeTemplate)}" data-language="${safeLanguage}">` +
        `<strong>Campaign template</strong><br/>` +
        `${escapeHtml(safeTemplate)}` +
        `<br/><span>Language: ${safeLanguage}</span></div>`
    );
}

function campaignChatName(messageBody) {
    const text = String(messageBody || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    return clip(text || "Campaign", 80);
}

function parentFields(contactKey) {
    const key = String(contactKey || "").trim();
    if (key.startsWith("00Q")) return { Lead__c: key };
    if (key.startsWith("003")) return { Contact__c: key };
    return {};
}

function reduceTrackingRows(rows) {
    const bySend = new Map();

    for (const row of rows) {
        const sendId = String(row.SendIdentifier || "").trim();
        const status = normalizeTrackingStatus(row.Status);
        if (!sendId || !status) continue;

        const eventAt = parseEventDate(row.EventDateUTC);
        const current = bySend.get(sendId) || {
            sendId,
            status: "",
            rank: 0,
            eventAt: null,
            row
        };
        const incomingRank = STATUS_RANK[status] || 0;
        const isNewer =
            eventAt &&
            (!current.eventAt || eventAt.getTime() >= current.eventAt.getTime());
        const shouldReplace =
            incomingRank > current.rank ||
            (incomingRank === current.rank && isNewer) ||
            !current.status;

        if (shouldReplace) {
            bySend.set(sendId, { sendId, status, rank: incomingRank, eventAt, row });
        }
    }

    return [...bySend.values()];
}

function toTrackingRecord(item, { includeParent = true } = {}) {
    const row = item.row;
    const activity = String(row.ActivityName || "").trim();
    const reason = String(row.Reason || "").trim();
    const messageBody = buildCampaignMessage(activity);
    const record = {
        attributes: { type: "Chats__c" },
        MC_Integration_Key__c: `TR:${item.sendId}`,
        Name: campaignChatName(messageBody),
        Message__c: messageBody,
        Send__c: true,
        Response__c: false,
        MC_Cloud__c: true,
        Delivery_Status__c: item.status,
        Delivery_Error__c: item.status === "failed" ? clip(reason, 255) : null,
        Delivery_Updated__c: item.eventAt ? item.eventAt.toISOString() : null,
        Mark_as_Read__c: item.status === "read",
        Viewed_Date__c: item.status === "read" ? clip(row.EventDateUTC, 255) : null,
        MC_Send_Identifier__c: item.sendId,
        MC_Channel_ID__c: clip(row.ChannelID || row.ChannelId, 100)
    };

    if (includeParent) {
        Object.assign(record, parentFields(row.ContactKey));
    }
    return record;
}

function resultErrorText(result) {
    const errors = result?.errors || [];
    return errors.map((err) => err.message || err.statusCode || "").join("; ");
}

async function processTrackingCsv(auth, csvPath, zipName) {
    const rows = parseInboundCsv(csvPath);
    const sends = reduceTrackingRows(rows);
    const skipped = rows.filter((row) => {
        const sendId = String(row.SendIdentifier || "").trim();
        return !sendId || !normalizeTrackingStatus(row.Status);
    }).length;
    console.log(
        `  Tracking ${path.basename(csvPath)}: ${rows.length} row(s), ${sends.length} send(s)`
    );

    let success = 0;
    let failed = 0;
    const records = sends.map((item) => toTrackingRecord(item));
    let results = [];

    try {
        results = await upsertTrackingChats(auth, records);
    } catch (err) {
        const detail = err.response?.data
            ? JSON.stringify(err.response.data)
            : err.message;
        appendLog(
            "sync-failures.log",
            `TRACKING BATCH FAIL ${zipName} / ${path.basename(csvPath)}: ${detail}`
        );
        throw err;
    }

    const retryIndexes = [];
    results.forEach((result, index) => {
        if (result?.success) {
            success += 1;
            return;
        }
        const detail = resultErrorText(result);
        if (/converted/i.test(detail)) {
            retryIndexes.push(index);
            return;
        }
        failed += 1;
        const sendId = sends[index]?.sendId;
        console.error(`  FAIL TR:${sendId}: ${detail}`);
        appendLog(
            "sync-failures.log",
            `FAIL TR:${sendId} (${zipName} / ${path.basename(csvPath)}): ${detail}`
        );
    });

    if (retryIndexes.length) {
        const retryRecords = retryIndexes.map((index) =>
            toTrackingRecord(sends[index], { includeParent: false })
        );
        const retried = await upsertTrackingChats(auth, retryRecords);
        retried.forEach((result, index) => {
            const sendId = sends[retryIndexes[index]]?.sendId;
            if (result?.success) {
                success += 1;
                return;
            }
            failed += 1;
            const detail = resultErrorText(result);
            console.error(`  FAIL TR:${sendId}: ${detail}`);
            appendLog(
                "sync-failures.log",
                `FAIL TR:${sendId} (${zipName} / ${path.basename(csvPath)}): ${detail}`
            );
        });
    }

    return { success, skipped, failed, total: rows.length, sends: sends.length };
}

async function processZipFile(auth, localZipPath, zipName) {
    const extractDir = path.join(
        DOWNLOADS_DIR,
        "_extracted",
        path.basename(zipName, path.extname(zipName))
    );

    if (fs.existsSync(extractDir)) {
        fs.rmSync(extractDir, { recursive: true, force: true });
    }

    const { trackingFiles, skipped } = extractTrackingCsvFiles(localZipPath, extractDir);
    for (const name of skipped) {
        console.log(`  Skipped inbound/other file: ${name}`);
    }
    if (trackingFiles.length === 0) {
        throw new Error(`No tracking CSV found inside ${zipName}`);
    }

    const summary = {
        success: 0,
        skipped: 0,
        failed: 0,
        total: 0,
        csvCount: trackingFiles.length
    };

    for (const csvPath of trackingFiles) {
        const part = await processTrackingCsv(auth, csvPath, zipName);
        summary.success += part.success;
        summary.skipped += part.skipped;
        summary.failed += part.failed;
        summary.total += part.total;
    }

    return summary;
}

function moveToProcessed(localZipPath, zipName) {
    const target = path.join(PROCESSED_DIR, zipName);
    if (fs.existsSync(target)) {
        const stamped = `${path.basename(zipName, ".zip")}_${Date.now()}.zip`;
        fs.renameSync(localZipPath, path.join(PROCESSED_DIR, stamped));
        return stamped;
    }
    fs.renameSync(localZipPath, target);
    return zipName;
}

async function runSync() {
    ensureDirs();

    console.log("1) Authenticating with Salesforce (JWT)...");
    const auth = await getSalesforceAccessToken({
        privateKeyPath: resolvePrivateKeyPath()
    });
    // Normalize for salesforceChatService
    auth.access_token = auth.accessToken;
    auth.instance_url = auth.instanceUrl;
    console.log(`   Connected: ${auth.instanceUrl}`);

    const remoteDir = process.env.MC_SFTP_REMOTE_DIR || "/Export";
    const sftp = new SftpClient();

    try {
        console.log("2) Connecting to Marketing Cloud SFTP...");
        await sftp.connect(getSftpOptions());
        console.log("   SFTP connected.");

        console.log(`3) Listing ZIP files in ${remoteDir}...`);
        const listing = await sftp.list(remoteDir);
        const zipFiles = listing.filter(
            (f) => f.type !== "d" && f.name.toLowerCase().endsWith(".zip")
        );

        if (zipFiles.length === 0) {
            console.log("   No ZIP files found. Nothing to process.");
            appendLog("sync.log", `No ZIP files in ${remoteDir}`);
            return;
        }

        console.log(`   Found ${zipFiles.length} ZIP file(s).`);

        const remoteProcessedDir = path.posix.join(remoteDir, "processed");
        try {
            const processedExists = await sftp.exists(remoteProcessedDir);
            if (!processedExists) {
                await sftp.mkdir(remoteProcessedDir, true);
            }
        } catch (err) {
            console.warn(`   Could not ensure ${remoteProcessedDir}: ${err.message}`);
        }

        for (const file of zipFiles) {
            const remotePath = path.posix.join(remoteDir, file.name);
            const localZipPath = path.join(DOWNLOADS_DIR, file.name);

            console.log(`\n4) Downloading ${file.name}...`);
            await sftp.fastGet(remotePath, localZipPath);
            console.log(`   Saved to downloads/${file.name}`);

            try {
                console.log(`5–7) Extract, parse, upsert for ${file.name}...`);
                const summary = await processZipFile(auth, localZipPath, file.name);
                console.log(
                    `   Rows: total=${summary.total}, success=${summary.success}, skipped=${summary.skipped}, failed=${summary.failed}`
                );

                console.log(`8) Moving ${file.name} to processed/...`);
                const movedAs = moveToProcessed(localZipPath, file.name);

                // Archive on SFTP so the next poll does not re-download forever.
                try {
                    const remoteDest = path.posix.join(remoteProcessedDir, file.name);
                    await sftp.rename(remotePath, remoteDest);
                    console.log(`   Archived remote -> ${remoteDest}`);
                } catch (moveErr) {
                    console.warn(`   Remote archive skipped: ${moveErr.message}`);
                }

                appendLog(
                    "sync.log",
                    `OK ${file.name} -> processed/${movedAs} | total=${summary.total} success=${summary.success} skipped=${summary.skipped} failed=${summary.failed}`
                );
            } catch (err) {
                console.error(`   ZIP FAILED ${file.name}: ${err.message}`);
                appendLog(
                    "sync-failures.log",
                    `ZIP FAIL ${file.name}: ${err.message}`
                );
                // Leave file in downloads/ for retry
            }
        }

        console.log("\nSync complete.");
    } finally {
        await sftp.end().catch(() => {});
    }
}

if (require.main === module) {
    runSync().catch((err) => {
        console.error("SYNC FAILED:", err.message || err);
        appendLog("sync-failures.log", `SYNC FAILED: ${err.message || err}`);
        process.exit(1);
    });
}

module.exports = { runSync };
