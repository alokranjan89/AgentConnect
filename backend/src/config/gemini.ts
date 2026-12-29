
import { env } from "./env";

if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured");
}

export default async function getGemini() {
    const { GoogleGenAI } = await import("@google/genai");

    return new GoogleGenAI({
        apiKey: env.GEMINI_API_KEY
    });
}
