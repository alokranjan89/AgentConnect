import pino from "pino";
import { env } from "./env";

const logger = pino({
    level: env.NODE_ENV === "development" ? "debug" : "info",

    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
        paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            "req.headers.x-api-key"
        ],
        censor: "[REDACTED]"
    }
});

export default logger;