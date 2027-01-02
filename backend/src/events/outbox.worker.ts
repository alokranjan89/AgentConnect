import { recordProgress } from "./worker-health";
import { EVENT_TOPICS } from "./event.topics";
import { randomUUID } from "node:crypto";
import prisma from "../config/database";
import logger from "../config/logger";
import {
    connectProducer,
    disconnectProducer,
    publishEvent
} from "./producer";
import { markEventPublished } from "../repositories/outbox.repository";

interface ClaimedOutboxEvent {
    id: string;
    topic: string;
    aggregateId: string;
    payload: Record<string, unknown>;
    attempts: number;
    lockToken: string;
}

const POLL_INTERVAL_MS = 1000;
const LOCK_TIMEOUT_MS = 60_000;
const MAX_ATTEMPTS = 8;
const BATCH_SIZE = 20;

let pollTimer: NodeJS.Timeout | undefined;
let activePoll: Promise<void> | undefined;

async function claimEvents(): Promise<ClaimedOutboxEvent[]> {
    const lockToken = randomUUID();

    return prisma.$queryRaw<ClaimedOutboxEvent[]>`
        WITH candidates AS (
            SELECT "id"
            FROM "OutboxEvent"
            WHERE (
                "status" = 'PENDING'::"OutboxStatus"
                AND "nextRetryAt" <= NOW()
            ) OR (
                "status" = 'PROCESSING'::"OutboxStatus"
                AND "lockedAt" < NOW() - (${LOCK_TIMEOUT_MS} * INTERVAL '1 millisecond')
            )
            ORDER BY "createdAt" ASC
            LIMIT ${BATCH_SIZE}
            FOR UPDATE SKIP LOCKED
        )
        UPDATE "OutboxEvent" AS event
        SET
            "status" = 'PROCESSING'::"OutboxStatus",
            "attempts" = event."attempts" + 1,
            "lockedAt" = NOW(),
            "lockToken" = ${lockToken}::uuid
        FROM candidates
        WHERE event."id" = candidates."id"
        RETURNING
            event."id",
            event."topic",
            event."aggregateId",
            event."payload",
            event."attempts",
            event."lockToken"
    `;
}

async function markPublished(event: ClaimedOutboxEvent): Promise<void> {
    const updated = await markEventPublished(event.id, event.lockToken);
    if (!updated) {
        logger.warn(
            { eventId: event.id },
            "Outbox event publish acknowledgement lost its lock"
        );
    }
}

async function markFailed(
    event: ClaimedOutboxEvent,
    error: unknown
): Promise<void> {
    const message = error instanceof Error
        ? error.message
        : String(error);
    const exhausted = event.attempts >= MAX_ATTEMPTS;
    let status: "PENDING" | "FAILED" = "PENDING";
    let lastError = message;

    if (exhausted) {
        try {
            await publishEvent(
                EVENT_TOPICS.POST_CREATED_DLQ,
                event.id,
                {
                    eventId: event.id,
                    originalTopic: event.topic,
                    aggregateId: event.aggregateId,
                    attempts: event.attempts,
                    lastError: message,
                    payload: event.payload,
                    failedAt: new Date().toISOString()
                }
            );
            status = "FAILED";
        } catch (deadLetterError) {
            lastError = `${message}; DLQ publish failed: ${deadLetterError instanceof Error
                ? deadLetterError.message
                : String(deadLetterError)}`;
            logger.error(
                { err: deadLetterError, eventId: event.id },
                "Failed to publish event to the dead-letter topic"
            );
        }
    }

    const delayMs = Math.min(
        5 * 60_000,
        1000 * 2 ** Math.min(event.attempts, 8)
    );

    await prisma.outboxEvent.updateMany({
        where: {
            id: event.id,
            status: "PROCESSING",
            lockToken: event.lockToken
        },
        data: {
            status,
            nextRetryAt: new Date(Date.now() + delayMs),
            lockedAt: null,
            lockToken: null,
            lastError: lastError.slice(0, 2000)
        }
    });
}

async function processBatch(): Promise<void> {
    await connectProducer();
    const events = await claimEvents();

    for (const event of events) {
        try {
            await publishEvent(
                event.topic,
                event.aggregateId,
                event.payload
            );
            await markPublished(event);
        } catch (error) {
            logger.error(
                { err: error, eventId: event.id, topic: event.topic },
                "Failed to publish outbox event"
            );
            await markFailed(event, error);
        }
    }
}

function poll(): void {
    if (activePoll) {
        return;
    }

    activePoll = processBatch()
        .then(() => recordProgress("outbox"))
        .catch((error: unknown) => {
            logger.error({ err: error }, "Outbox polling failed");
        })
        .finally(() => {
            activePoll = undefined;
        });
}

export function startOutboxWorker(): void {
    if (pollTimer) {
        return;
    }

    poll();
    pollTimer = setInterval(poll, POLL_INTERVAL_MS);
    pollTimer.unref();
    logger.info("Outbox worker started");
}

export async function stopOutboxWorker(): Promise<void> {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = undefined;
    }

    await activePoll;
    await disconnectProducer();
    logger.info("Outbox worker stopped");
}
