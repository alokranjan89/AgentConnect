import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { createClient } from "redis";
import { env } from "../config/env";
import logger from "../config/logger";

export const redis = env.REDIS_URL && env.PROCESS_ROLE !== "worker" ? createClient({ url: env.REDIS_URL, disableOfflineQueue: true }) : null;
redis?.on("error", () => logger.error(env.NODE_ENV === "development"
    ? "Redis unavailable. Run docker compose up -d --wait redis from the project root. The API waits for Redis at startup."
    : "Redis connection unavailable"));

export const ready = redis?.connect();
export function createLimiter() {
    const client = redis;
    return rateLimit({
        windowMs: 60000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false,
        store: client ? new RedisStore({
            prefix: "ac:rate:",
            sendCommand: async (...args) => { await ready; return client.sendCommand(args); }
        }) : undefined
    });
}
