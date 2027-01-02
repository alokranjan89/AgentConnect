
import getGemini from "../config/gemini";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;

export async function generateEmbedding(
    text: string
): Promise<number[]> {

    const normalizedText = text.trim();

    if (!normalizedText) {
        throw new Error("Embedding input cannot be empty");
    }

    const gemini = await getGemini();
    const response = await gemini.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: normalizedText,
        config: {
            httpOptions: { timeout: 8000 },
            outputDimensionality: EMBEDDING_DIMENSIONS
        }
    });

    const embedding = response.embeddings?.[0]?.values;

    if (
        !embedding ||
        embedding.length !== EMBEDDING_DIMENSIONS ||
        !embedding.every(Number.isFinite)
    ) {
        throw new Error("Invalid embedding received from Gemini");
    }

    return embedding;
}
