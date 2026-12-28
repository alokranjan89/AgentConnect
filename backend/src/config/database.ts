
import { PrismaClient } from "@prisma/client";
import logger from "./logger";

const prisma = new PrismaClient({
    log: ["error", "warn"]
});

export async function connectDatabase(): Promise<void> {
    try {
        await prisma.$connect();

        logger.info("Database connected successfully");
    } catch (error) {
        logger.error(
            { err: error },
            "Database connection failed"
        );

        throw error;
    }
}

export async function disconnectDatabase(): Promise<void> {
    await prisma.$disconnect();

    logger.info("Database disconnected");
}

export default prisma;
