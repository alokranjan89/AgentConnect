
import { Kafka, logLevel } from "kafkajs";
import { env } from "./env";

const kafka = new Kafka({
    clientId: env.KAFKA_CLIENT_ID,

    brokers: env.KAFKA_BROKERS
        .split(",")
        .map(broker => broker.trim())
        .filter(Boolean),

    connectionTimeout: 10000,

    requestTimeout: 30000,

    retry: {
        initialRetryTime: 300,
        retries: 5
    },

    logLevel: logLevel.INFO
});

export default kafka;
