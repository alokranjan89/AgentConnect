
import "dotenv/config";

import app from "./app";
import { env } from "./config/env";
import logger from "./config/logger";
import {
    connectDatabase,
    disconnectDatabase
} from "./config/database";

async function startServer(): Promise<void> {
    try {
        await connectDatabase();

        const server = app.listen(env.PORT, () => {
            logger.info(
                `AgentConnect running in ${env.NODE_ENV} mode on port ${env.PORT}`
            );
        });

        const shutdown = async (signal: string) => {
            logger.info(`${signal} received. Shutting down...`);

            server.close(async () => {
                await disconnectDatabase();
                process.exit(0);
            });
        };

        process.on("SIGTERM", () => void shutdown("SIGTERM"));
        process.on("SIGINT", () => void shutdown("SIGINT"));

    } catch (error) {
        logger.fatal(
            { err: error },
            "Failed to start AgentConnect"
        );

        process.exit(1);
    }
}

void startServer();
