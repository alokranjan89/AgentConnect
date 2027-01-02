import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";
import logger from "../config/logger";

const requestLogger = pinoHttp({
    logger,
    serializers: {
        req(req) {
            const path = String(req.url).split("?")[0];
            return { id: req.id, method: req.method, path: path.startsWith("/api/auth/") ? "/api/auth" : path };
        },
        res(res) { return { statusCode: res.statusCode }; }
    },

    genReqId: (req, res) => {
        const incomingId = req.headers["x-request-id"];

        // Accept a valid existing request ID.
        if (
            typeof incomingId === "string" &&
            /^[a-zA-Z0-9._-]{1,128}$/.test(incomingId)
        ) {
            res.setHeader("x-request-id", incomingId);
            return incomingId;
        }

        // Generate a new ID otherwise.
        const requestId = randomUUID();

        res.setHeader("x-request-id", requestId);

        return requestId;
    }
});

export default requestLogger;
