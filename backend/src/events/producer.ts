
import kafka from "../config/kafka";
import logger from "../config/logger";
import { Partitioners } from "kafkajs";
import { EVENT_TOPICS } from "./event.topics";

const producer = kafka.producer({
    createPartitioner: Partitioners.DefaultPartitioner,
    allowAutoTopicCreation: false,
    idempotent: true,
    maxInFlightRequests: 1
});

let connected = false;

let connection: Promise<void> | undefined;
export function connectProducer() {
    return connection ??= openProducer().finally(() => { connection = undefined; });
}

async function openProducer(): Promise<void> {
    if (connected) {
        return;
    }

    const admin = kafka.admin();
    await admin.connect();
    try {
        await admin.createTopics({
            waitForLeaders: true,
            topics: [
                {
                    topic: EVENT_TOPICS.POST_CREATED,
                    numPartitions: 1,
                    replicationFactor: 1
                },
                {
                    topic: EVENT_TOPICS.POST_CREATED_DLQ,
                    numPartitions: 1,
                    replicationFactor: 1
                }
            ]
        });
    } finally {
        await admin.disconnect();
    }

    await producer.connect();
    connected = true;

    logger.info("Kafka producer connected successfully");
}

export async function disconnectProducer(): Promise<void> {
    if (!connected) {
        return;
    }

    await producer.disconnect();
    connected = false;

    logger.info("Kafka producer disconnected");
}

export async function publishEvent<T extends object>(
    topic: string,
    key: string,
    payload: T
): Promise<void> {

    await connectProducer();
    await producer.send({
        topic,
        acks: -1,
        messages: [
            {
                key,
                value: JSON.stringify(payload)
            }
        ]
    });

    logger.info(
        { topic, key },
        "Kafka event published successfully"
    );
}
