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

    REDIS_URL: z.string().url().optional(),

    GEMINI_API_KEY: z.string().min(1).optional()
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