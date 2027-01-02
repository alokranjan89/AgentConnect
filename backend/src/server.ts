
import "dotenv/config";

import { startNotificationWorkers } from "./modules/notification/worker";
import { redis, ready } from "./middleware/limits";
import { startWorkerHealth } from "./events/worker-health";
import app from "./app";
import { initializeAuth } from "./config/auth";
import { connectProducer } from "./events/producer";
import { env } from "./config/env";
import logger from "./config/logger";
import {
    connectDatabase,
    disconnectDatabase
} from "./config/database";
import {
    startOutboxWorker,
    stopOutboxWorker
} from "./events/outbox.worker";
import {
    startKafkaConsumer,
    stopKafkaConsumer
} from "./events/consumer";

async function startServer(): Promise<void> {
    try {
        await ready;
        await connectDatabase();
        if (env.PROCESS_ROLE !== "worker") await initializeAuth();
        if (env.PROCESS_ROLE !== "api") await connectProducer();
        const stopWorkers = env.PROCESS_ROLE === "api" ? null : startNotificationWorkers();
        if (stopWorkers) {
            startOutboxWorker();
            startKafkaConsumer();
        }

        const server = env.PROCESS_ROLE === "worker" ? startWorkerHealth() : app.listen(env.PORT, () => {
            logger.info(
                `AgentConnect running in ${env.NODE_ENV} mode on port ${env.PORT}`
            );
        });

        let stopping = false;
        const shutdown = async (signal: string) => {
            if (stopping) return;
            stopping = true;
            setTimeout(() => {
                logger.error("Shutdown deadline exceeded");
                process.exit(1);
            }, 40000).unref();
            logger.info(`${signal} received. Shutting down...`);

            if (server) await new Promise<void>(resolve => server.close(() => resolve()));
            if (stopWorkers) {
                await stopKafkaConsumer();
                await stopOutboxWorker();
                await stopWorkers();
            }
            redis?.destroy();
            await disconnectDatabase();
            process.exit(0);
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
