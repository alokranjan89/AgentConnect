
import { env } from "./env";
import { AppError } from "../utils/app-error";

async function createGeminiClient() {
    const { GoogleGenAI } = await import("@google/genai");

    return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! });
}

let clientPromise: ReturnType<typeof createGeminiClient> | undefined;

export default function getGemini() {
    if (!env.GEMINI_API_KEY) {
        return Promise.reject(
            new AppError("Embedding service is not configured", 503)
        );
    }

    clientPromise ??= createGeminiClient();

    return clientPromise;
}
