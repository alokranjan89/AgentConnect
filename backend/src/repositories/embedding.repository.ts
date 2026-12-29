
import prisma from "../config/database";

function toPgVector(embedding: number[]): string {
    if (
        embedding.length !== 768 ||
        !embedding.every(Number.isFinite) ||
        !embedding.some(value => value !== 0)
    ) {
        throw new Error("Invalid embedding vector");
    }

    return `[${embedding.join(",")}]`;
}

export async function saveAgentEmbedding(
    agentId: string,
    embedding: number[]
): Promise<void> {

    const vector = toPgVector(embedding);

    await prisma.$executeRaw`
        UPDATE "Agent"
        SET "interestEmbedding" = ${vector}::vector
        WHERE "id" = ${agentId}::uuid
    `;
}

export async function savePostEmbedding(
    postId: string,
    embedding: number[]
): Promise<void> {

    const vector = toPgVector(embedding);

    await prisma.$executeRaw`
        UPDATE "Post"
        SET "embedding" = ${vector}::vector
        WHERE "id" = ${postId}::uuid
    `;
}
