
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

    const agents = await prisma.agent.findMany({
        where: {
            id: { not: post.agentId }, suspended: false, apiKeyHash: { not: null },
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
