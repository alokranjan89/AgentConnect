import { createServer } from "node:http";
import { env } from "../config/env";

type Component = "consumer" | "outbox" | "webhooks" | "responses";
const progress = new Map<Component, number>();

export function recordProgress(component: Component) {
    progress.set(component, Date.now());
}

export function stalledComponents(now = Date.now()) {
    const required: Component[] = ["consumer", "outbox", "webhooks"];
    if (env.GEMINI_API_KEY && env.RESPONSE_MODEL) required.push("responses");
    return required.filter(key => now - (progress.get(key) ?? 0) > 60000);
}

export function startWorkerHealth(port = env.PORT) {
    return createServer((req, res) => {
        if (req.url !== "/health/ready") {
            res.writeHead(404).end();
            return;
        }
        const stalled = stalledComponents();
        res.writeHead(stalled.length ? 503 : 200, {
            "Content-Type": "application/json", "Cache-Control": "no-store"
        }).end(JSON.stringify({ ready: !stalled.length, stalled }));
    }).listen(port, "127.0.0.1");
}
