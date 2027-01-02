import pino from "pino";
import { env } from "./env";

const logger = pino({
    level: env.NODE_ENV === "development" ? "debug" : "info",

    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
        paths: [
            "req.headers.authorization",
            "res.headers['set-cookie']",
            "req.headers.referer",
            "req.headers.cookie",
            "req.headers['x-api-key']",
            "req.headers['x-company-key']",
            "req.headers['x-admin-key']"
        ],
        censor: "[REDACTED]"
    }
});

export default logger;
