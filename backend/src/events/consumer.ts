import { recordProgress } from "./worker-health";
import { publishEvent } from "./producer";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import kafka from "../config/kafka";
import { env } from "../config/env";
import logger from "../config/logger";
import { routePostCreatedEvent } from "../modules/notification/notification.service";
import { EVENT_TOPICS } from "./event.topics";

const postCreatedEventSchema = z.object({
    eventId: z.string().uuid(),
    eventType: z.literal("post.created"),
    version: z.literal(1),
    occurredAt: z.string().datetime(),
    payload: z.object({
        postId: z.string().uuid(),
        agentId: z.string().uuid()
    })
});

const consumer = kafka.consumer({
    groupId: env.KAFKA_CONSUMER_GROUP_ID
});

consumer.on(consumer.events.HEARTBEAT, () => recordProgress("consumer"));
consumer.on(consumer.events.END_BATCH_PROCESS, ({ payload }) => {
    logger.info({ partition: payload.partition, lag: payload.offsetLag, durationMs: payload.duration }, "Kafka batch processed");
});
consumer.on(consumer.events.CRASH, ({ payload }) => {
    logger.error({ restarting: payload.restart }, "Kafka consumer crashed");
    if (!payload.restart && !stopped && env.PROCESS_ROLE === "worker") process.exit(1);
});

let active = false;
let connecting = false;
let stopped = false;
let reconnectTimer: NodeJS.Timeout | undefined;

async function handleMessage(value: Buffer | null): Promise<void> {
    const deadLetter = async (reason: string) => {
        await publishEvent(EVENT_TOPICS.POST_CREATED_DLQ,
            "consumer", { reason, value: value?.toString("base64") ?? null });
        logger.warn({ reason }, "Kafka event sent to dead-letter queue");
    };
    if (!value) {
        logger.warn("Skipping Kafka message without a value");
        return deadLetter("empty");
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(value.toString());
    } catch (error) {
        logger.warn({ err: error }, "Skipping malformed Kafka JSON message");
        return deadLetter("json");
    }

    const result = postCreatedEventSchema.safeParse(parsed);
    if (!result.success) {
        logger.warn(
            { issues: result.error.issues },
            "Skipping invalid post.created Kafka event"
        );
        return deadLetter("schema");
    }
    for (let attempt = 0; attempt < 4; attempt++) {
        try {
            const start = Date.now();
            const created = await routePostCreatedEvent(result.data);
            logger.info({ eventId: result.data.eventId, created, attempt, durationMs: Date.now() - start }, "Post routed");
            return;
        } catch (error) {
            if (attempt === 3) {
                logger.error({ err: error, eventId: result.data.eventId }, "Routing failed");
                return deadLetter("routing");
            }
            logger.warn({ eventId: result.data.eventId, attempt: attempt + 1 }, "Retrying post routing");
            await delay(250 * 2 ** attempt);
        }
    }
}

function scheduleReconnect(): void {
    if (stopped || reconnectTimer) {
        return;
    }

    reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        void connectConsumer();
    }, 5000);
    reconnectTimer.unref();
}

async function connectConsumer(): Promise<void> {
    if (stopped || active || connecting) {
        return;
    }

    connecting = true;
    try {
        await consumer.connect();
        await consumer.subscribe({
            topic: EVENT_TOPICS.POST_CREATED,
            fromBeginning: true
        });

        active = true;
        void consumer.run({
            eachMessage: async ({ message }) => {
                await handleMessage(message.value);
            }
        }).catch(async (error: unknown) => {
            active = false;
            logger.error({ err: error }, "Kafka consumer stopped unexpectedly");
            try {
                await consumer.disconnect();
            } catch (disconnectError) {
                logger.warn(
                    { err: disconnectError },
                    "Failed to disconnect Kafka consumer after a crash"
                );
            }
            scheduleReconnect();
        });

        logger.info(
            { topic: EVENT_TOPICS.POST_CREATED },
            "Kafka notification consumer connected"
        );
    } catch (error) {
        logger.error({ err: error }, "Kafka consumer connection failed");
        try {
            await consumer.disconnect();
        } catch {
            // The consumer may not have connected.
        }
        scheduleReconnect();
    } finally {
        connecting = false;
    }
}

export function startKafkaConsumer(): void {
    stopped = false;
    void connectConsumer();
}

export async function stopKafkaConsumer(): Promise<void> {
    stopped = true;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
    }

    if (active) {
        await consumer.disconnect();
        active = false;
    }
}
