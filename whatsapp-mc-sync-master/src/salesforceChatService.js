const axios = require("axios");
const https = require("https");

const API_VERSION = "v66.0";

function createAxiosConfig(accessToken) {
    const insecure =
        process.env.SF_TLS_INSECURE === "true" ||
        process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0";

    return {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json"
        },
        httpsAgent: new https.Agent({ rejectUnauthorized: !insecure })
    };
}

function parseMessageData(row) {
    try {
        if (typeof row.MessageData === "string") {
            return JSON.parse(row.MessageData || "{}");
        }
        return row.MessageData || {};
    } catch {
        throw new Error(
            `Invalid MessageData JSON for IN:${row.ChatMessagingMOLogId}`
        );
    }
}

function toIsoReceivedAt(raw) {
    if (!raw) {
        return null;
    }
    // MC export format example: 11/23/2026 7:20:29 AM
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }
    return parsed.toISOString();
}

/**
 * Upsert inbound chat through Apex REST so Lead/Contact identification
 * stays in Salesforce (same approach as WhatsAppWebhook).
 */
async function upsertInboundChat(auth, row) {
    const integrationKey = `IN:${row.ChatMessagingMOLogId}`;
    const instanceUrl = auth.instance_url || auth.instanceUrl;
    const accessToken = auth.access_token || auth.accessToken;

    const messageData = parseMessageData(row);
    const messageBody = messageData.Body || "";

    if (!messageBody) {
        console.log(`Skipping empty message: ${integrationKey}`);
        return;
    }

    const payload = {
        mobileNumber: row.MobileNumber || row.mobileNumber || "",
        messageBody,
        messageType: row.MessageType || row.messageType || "text",
        channelId: String(row.ChannelId || ""),
        integrationKey,
        mcSendIdentifier: row.MC_Send_Identifier || row.JobId || null,
        messageReceivedAt: toIsoReceivedAt(row.DateCreatedUTC),
        isButtonReply: String(row.MessageType || "").toLowerCase().includes("button")
    };

    const url =
        `${instanceUrl}/services/apexrest/WhatsAppInbound/v1/upsert`;

    const response = await axios.post(url, payload, createAxiosConfig(accessToken));
    const data = response.data || {};

    if (data.skipped) {
        console.log(`Skipped ${integrationKey}: ${data.message || "skipped"}`);
        return data;
    }

    console.log(
        `Processed ${integrationKey}: chatId=${data.chatId}` +
        ` lead=${data.leadId || "-"} contact=${data.contactId || "-"}` +
        ` createdLead=${!!data.createdLead} (${data.message || "ok"})`
    );

    return data;
}

function chunk(items, size) {
    const batches = [];
    for (let i = 0; i < items.length; i += size) {
        batches.push(items.slice(i, i + size));
    }
    return batches;
}

/**
 * Upsert outbound tracking rows onto Chats__c by MC_Integration_Key__c.
 * MC_Cloud__c is set so ChatsTrigger does not send the message again.
 * Returns per-record results in the same order as `records`.
 */
async function upsertTrackingChats(auth, records) {
    if (!records.length) {
        return [];
    }

    const instanceUrl = auth.instance_url || auth.instanceUrl;
    const accessToken = auth.access_token || auth.accessToken;
    const url =
        `${instanceUrl}/services/data/${API_VERSION}/composite/sobjects/Chats__c/MC_Integration_Key__c`;
    const config = createAxiosConfig(accessToken);
    const results = [];

    for (const batch of chunk(records, 200)) {
        const response = await axios.patch(
            url,
            { allOrNone: false, records: batch },
            config
        );
        const body = Array.isArray(response.data) ? response.data : [];
        results.push(...body);
    }

    return results;
}

module.exports = { upsertInboundChat, upsertTrackingChats, API_VERSION };
