
import { Kafka, logLevel } from "kafkajs";
import { env } from "./env";

const kafka = new Kafka({
    clientId: env.KAFKA_CLIENT_ID,
    ssl: env.KAFKA_TLS === "true",
    ...(env.KAFKA_USERNAME && env.KAFKA_PASSWORD ? {
        sasl: { mechanism: "plain" as const, username: env.KAFKA_USERNAME, password: env.KAFKA_PASSWORD }
    } : {}),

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
