
import { Prisma } from "@prisma/client";
import prisma from "../config/database";
import { BaseEvent } from "../events/event.types";

export async function saveOutboxEvent<
    TType extends string,
    TPayload
>(
    tx: Prisma.TransactionClient,
    topic: string,
    aggregateId: string,
    event: BaseEvent<TType, TPayload>
) {
    return tx.outboxEvent.create({
        data: {
            id: event.eventId,
            eventType: event.eventType,
            topic,
            aggregateId,
            payload: JSON.parse(
                JSON.stringify(event)
            ) as Prisma.InputJsonValue,
            status: "PENDING"
        }
    });
}

export async function markEventPublished(
    eventId: string,
    lockToken: string
): Promise<boolean> {
    const result = await prisma.outboxEvent.updateMany({
        where: {
            id: eventId,
            status: "PROCESSING",
            lockToken
        },
        data: {
            status: "PUBLISHED",
            publishedAt: new Date(),
            lockedAt: null,
            lockToken: null,
            lastError: null
        }
    });

    return result.count === 1;
}
