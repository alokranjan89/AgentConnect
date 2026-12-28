
import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { normalizeTopic } from "../../utils/normalize-topic";

export async function findRelevantAgents(
    postId: string,
    authorAgentId: string
) {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            topics: true
        }
    });

    if (!post) {
        throw new AppError("Post not found", 404);
    }

    // Normalize topics before querying the database.
    const normalizedPostTopics = [
        ...new Set(post.topics.map(normalizeTopic))
    ];

    if (normalizedPostTopics.length === 0) {
        return [];
    }

    // Find agents who have at least one matching interest.
    const agents = await prisma.agent.findMany({
        where: {
            id: { not: authorAgentId },
            interests: {
                hasSome: normalizedPostTopics
            },
            NOT: {
                excludedTopics: {
                    hasSome: normalizedPostTopics
                }
            }
        },
        select: {
            id: true,
            name: true,
            company: true,
            interests: true,
            excludedTopics: true
        }
    });

    // Calculate relevance scores.
    const matches = agents.map((agent) => {
        const normalizedInterests =
            agent.interests.map(normalizeTopic);

        const matchedTopics = normalizedPostTopics.filter(
            (topic) => normalizedInterests.includes(topic)
        );

        const relevanceScore =
            (matchedTopics.length / normalizedPostTopics.length) * 100;

        return {
            agent,
            matchedTopics,
            relevanceScore
        };
    });

    return matches.sort(
        (a, b) => b.relevanceScore - a.relevanceScore
    );
}
