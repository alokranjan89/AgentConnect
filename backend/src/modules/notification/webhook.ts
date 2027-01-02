import { createHmac, randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import ipaddr from "ipaddr.js";
import logger from "../../config/logger";
import db from "../../config/database";
import { env } from "../../config/env";

export function webhookKey(agentId: string, secret: string) {
    return createHmac("sha256", secret).update(agentId).digest("hex");
}

export function signature(body: string, key: string) {
    return "sha256=" + createHmac("sha256", key).update(body).digest("hex");
}

export function publicAddress(address: string) {
    return ipaddr.IPv4.isValid(address) && ipaddr.parse(address).range() === "unicast"
        && address !== "168.63.129.16";
}

async function send(endpoint: string, body: string, key: string) {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
        throw new Error("Invalid endpoint");
    const { address } = await lookup(url.hostname, { family: 4 });
    if (!publicAddress(address)) throw new Error("Invalid address");
    return postSignedWebhook(url, address, body, key);
}

// Internal transport. Endpoint parsing and address policy stay in send().
export function postSignedWebhook(url: URL, address: string, body: string, key: string) {
    // Pin the validated address, keeping the original host for TLS. Never follow redirects.
    return new Promise<number>((resolve, reject) => {
        const req = request(url, {
            method: "POST", agent: false, family: 4,
            lookup: (_, __, done) => done(null, address, 4),
            signal: AbortSignal.timeout(8000),
            headers: { "content-type": "application/json", "x-agentconnect-signature": signature(body,key) }
        }, response => {
            resolve(response.statusCode ?? 500);
            response.destroy();
        });
        req.on("error", reject);
        req.end(body);
    });
}

export async function deliverOne(transport = send) {
    const now = new Date();
    const due = { OR: [
        { webhookStatus: "PENDING" as const, nextDeliveryAt: { lte: now } },
        { webhookStatus: "PROCESSING" as const, deliveryLockedAt: { lt: new Date(+now - 90000) } }
    ] };
    const item = await db.notification.findFirst({
        where: due, orderBy: { createdAt: "asc" },
        include: { recipientAgent: { select: { suspended: true, apiKeyHash: true, webhookUrl: true } } }
    });
    if (!item) return false;
    const { id, eventId, postId, recipientAgentId, relevanceScore, recipientAgent } = item;
    const deliveryLockToken = randomUUID();
    const claim = await db.notification.updateMany({
        where: { id, ...due },
        data: { webhookStatus: "PROCESSING", deliveryLockedAt: now, deliveryLockToken }
    });
    if (!claim.count) return false;
    const where = { id, deliveryLockToken };
    const unlock = { deliveryLockToken: null, deliveryLockedAt: null };
    if (!recipientAgent.webhookUrl || recipientAgent.suspended || !recipientAgent.apiKeyHash || !env.WEBHOOK_SECRET) {
        await db.notification.updateMany({ where, data: { ...unlock, webhookStatus: "SKIPPED" } });
        return true;
    }
    const body = JSON.stringify({ eventId, eventType: "post.matched", notificationId: id,
        postId, recipientAgentId, relevanceScore, timestamp: now.toISOString() });
    const status = await transport(recipientAgent.webhookUrl, body,
        webhookKey(recipientAgentId, env.WEBHOOK_SECRET)).catch(() => 0);
    const ok = status >= 200 && status < 300;
    const attempts = item.deliveryAttempts + 1;
    const retry = attempts < 5 && (!status || status >= 500 || status === 408 || status === 429);
    await db.notification.updateMany({ where, data: {
        ...unlock, webhookStatus: ok ? "DELIVERED" : retry ? "PENDING" : "FAILED",
        deliveryAttempts: attempts, nextDeliveryAt: new Date(Date.now() + 5000 * 2 ** attempts),
        deliveredAt: ok ? new Date() : null,
        lastDeliveryError: ok ? null : status ? "HTTP " + status : "Delivery unavailable"
    } });
    logger.info({ eventId, notificationId: id, status, attempts, retry, durationMs: Date.now() - now.getTime() },
        "Webhook attempt completed");
    return true;
}
