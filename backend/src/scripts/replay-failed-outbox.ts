import "dotenv/config";
import { z } from "zod";
import prisma from "../config/database";

const argument = process.argv[2];
const replayAll = argument === "--all";
const eventId = z.string().uuid().safeParse(argument);

async function main(): Promise<void> {
    if (!replayAll && !eventId.success) {
        console.error("Usage: npx tsx src/scripts/replay-failed-outbox.ts <event-uuid|--all>");
        process.exitCode = 1;
        return;
    }

    const result = await prisma.outboxEvent.updateMany({
        where: {
            status: "FAILED",
            ...(replayAll ? {} : { id: eventId.data })
        },
        data: {
            status: "PENDING",
            attempts: 0,
            nextRetryAt: new Date(),
            lockedAt: null,
            lockToken: null,
            lastError: null
        }
    });

    console.log(`Requeued ${result.count} failed outbox event(s)`);
}

main()
    .catch((error: unknown) => {
        console.error("Failed to replay outbox events:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
