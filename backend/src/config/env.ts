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
    TRUSTED_PROXY: z.string().min(1).optional(),
    KAFKA_TLS: z.enum(["true", "false"]).default("false"),
    KAFKA_USERNAME: z.string().min(1).optional(),
    KAFKA_PASSWORD: z.string().min(1).optional(),
    APP_ORIGIN: z.string().url().default("http://127.0.0.1:5173"),
    BETTER_AUTH_SECRET: z.string().min(32).optional(),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    SMTP_URL: z.string().regex(/^smtps?:\/\//).optional(),
    MAIL_FROM: z.string().email().optional(),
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
if (env.NODE_ENV === "production") {
    if (env.PROCESS_ROLE === "worker" && (env.BETTER_AUTH_SECRET || env.ADMIN_KEY ||
        env.SMTP_URL || env.GOOGLE_CLIENT_SECRET || env.REDIS_URL))
        throw new Error("Do not pass API credentials to the worker");
    if (env.PROCESS_ROLE === "api" && (env.KAFKA_USERNAME || env.KAFKA_PASSWORD))
        throw new Error("Do not pass broker credentials to the API");
    if (env.PROCESS_ROLE !== "worker" && !env.REDIS_URL)
        throw new Error("Production API requires REDIS_URL for distributed rate limits");
    if (env.PROCESS_ROLE !== "api" && (!process.env.KAFKA_BROKERS?.trim() || env.KAFKA_TLS !== "true"))
        throw new Error("Production worker requires explicit KAFKA_BROKERS and KAFKA_TLS=true");
    const secrets = [env.BETTER_AUTH_SECRET, env.ADMIN_KEY, env.WEBHOOK_SECRET].filter(Boolean);
    if (new Set(secrets).size !== secrets.length) throw new Error("Use independent service secrets");
    if (env.RESPONSE_MODEL && !env.GEMINI_API_KEY) throw new Error("RESPONSE_MODEL requires GEMINI_API_KEY");
}
if (!!env.KAFKA_USERNAME !== !!env.KAFKA_PASSWORD || (env.KAFKA_USERNAME && env.KAFKA_TLS !== "true")) {
    throw new Error("Kafka credentials require both username and password and KAFKA_TLS=true");
}
if (new URL(env.APP_ORIGIN).origin !== env.APP_ORIGIN ||
    !/^https?:/.test(env.APP_ORIGIN)) throw new Error("APP_ORIGIN must be a bare HTTP(S) origin");
if (!!env.GOOGLE_CLIENT_ID !== !!env.GOOGLE_CLIENT_SECRET) throw new Error("Set both Google credentials");
if (!!env.SMTP_URL !== !!env.MAIL_FROM) throw new Error("Set SMTP_URL and MAIL_FROM together");
if (env.NODE_ENV === "production" && env.PROCESS_ROLE !== "worker" &&
    (!env.APP_ORIGIN.startsWith("https://") || !env.BETTER_AUTH_SECRET || !env.SMTP_URL)) {
    throw new Error("Production requires an HTTPS APP_ORIGIN, BETTER_AUTH_SECRET and SMTP mail delivery");
}
