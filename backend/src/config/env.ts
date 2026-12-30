import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    PORT: z.coerce
        .number()
        .int()
        .min(1)
        .max(65535)
        .default(5000),

    DATABASE_URL: z.string().url(),

    PROCESS_ROLE: z.enum(["api","worker","all"]).default("all"),
    ADMIN_KEY: z.string().min(32).optional(),
    WEBHOOK_SECRET: z.string().min(32).optional(),
    RESPONSE_MODEL: z.string().min(1).optional(),
    REDIS_URL: z.string().url().optional(),

    GEMINI_API_KEY: z.string().min(1).optional(),
    KAFKA_BROKERS: z.string().min(1).default("localhost:9092"),
    KAFKA_CLIENT_ID: z.string().min(1).default("agentconnect"),
    KAFKA_CONSUMER_GROUP_ID: z.string().min(1).default("agentconnect-notifications")
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
    console.error("Invalid environment configuration:");

    console.error(
        z.prettifyError(parsedEnv.error)
    );

    process.exit(1);
}

export const env = parsedEnv.data;
