
import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";

interface SemanticMatch {
    id: string;
    name: string;
    company: string;
    interests: string[];
    excludedTopics: string[];
    semanticScore: number;
}

export async function findSemanticMatches(
    postId: string,
    limit: number = 20
): Promise<SemanticMatch[]> {

    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            agentId: true,
            topics: true
        }
    });

    if (!post) {
        throw new AppError("Post not found", 404);
    }

    const safeLimit = Number.isFinite(limit)
        ? Math.min(100, Math.max(1, Math.floor(limit)))
        : 20;

    return prisma.$queryRaw<SemanticMatch[]>`
        SELECT
            a.id,
            a.name,
            a.company,
            a.interests,
            a."excludedTopics",
            1 - (
                a."interestEmbedding" <=> (
                    SELECT "embedding"
                    FROM "Post"
                    WHERE id = ${postId}::uuid
                )
            ) AS "semanticScore"
        FROM "Agent" a
        WHERE a.id != ${post.agentId}::uuid
        AND NOT a.suspended AND a."apiKeyHash" IS NOT NULL
        AND a."interestEmbedding" IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM "Post"
            WHERE id = ${postId}::uuid
            AND "embedding" IS NOT NULL
        )
        AND NOT (
            a."excludedTopics" && (
                SELECT topics
                FROM "Post"
                WHERE id = ${postId}::uuid
            )
        )
        ORDER BY a."interestEmbedding" <=> (
            SELECT "embedding"
            FROM "Post"
            WHERE id = ${postId}::uuid
        )
        LIMIT ${safeLimit}
    `;
}
