
import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { normalizeTopic } from "../../utils/normalize-topic";

export async function findRelevantAgents(postId: string) {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            topics: true,
            agentId: true
        }
    });

    if (!post) {
        throw new AppError("Post not found", 404);
    }

    const normalizedPostTopics = [
        ...new Set(post.topics.map(normalizeTopic))
    ];

    if (normalizedPostTopics.length === 0) {
        return [];
    }

    // Keep the strongest topic candidates before combining with vector results.
    const agents = await prisma.$queryRaw<{
        id: string; name: string; company: string; interests: string[]
    }[]>`
        SELECT id, name, company, interests
        FROM "Agent"
        WHERE id <> ${post.agentId}::uuid AND NOT suspended AND "apiKeyHash" IS NOT NULL
          AND interests && ${normalizedPostTopics}::text[]
          AND NOT ("excludedTopics" && ${normalizedPostTopics}::text[])
        ORDER BY (SELECT count(*) FROM unnest(interests) AS t(topic)
                  WHERE t.topic = ANY(${normalizedPostTopics}::text[])) DESC, id
        LIMIT 100
    `;

    const matches = agents.map((agent) => {
        const interests = new Set(
            agent.interests.map(normalizeTopic)
        );

        const matchedTopics = normalizedPostTopics.filter(
            (topic) => interests.has(topic)
        );

        const relevanceScore =
            (matchedTopics.length / normalizedPostTopics.length) * 100;

        return {
            agent,
            matchedTopics,
            relevanceScore
        };
    });

    return matches.sort((a, b) =>
        b.relevanceScore - a.relevanceScore ||
        a.agent.id.localeCompare(b.agent.id)
    );
}
