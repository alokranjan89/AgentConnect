
import logger from "../../config/logger";
import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { normalizeTopic } from "../../utils/normalize-topic";
import { calculateHybridScore } from "../../utils/hybrid-score";
import { findRelevantAgents } from "./matching.service";
import { findSemanticMatches } from "./semantic-matching.service";
import { Prisma } from "@prisma/client";

interface HybridCandidate {
    id: string;
    name: string;
    company: string;
    interests: string[];
    adjustment: number;
    semanticScore: number;
}

export async function findHybridMatches(
    postId: string,
    limit: number = 20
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

    const safeLimit = Number.isFinite(limit)
        ? Math.min(100, Math.max(1, Math.floor(limit)))
        : 20;

    const [topicMatches, semanticMatches] =
        await Promise.all([
            findRelevantAgents(postId),
            findSemanticMatches(postId, 100)
        ]);

    const candidateIds = [
        ...new Set([
            ...topicMatches.map(match => match.agent.id),
            ...semanticMatches.map(match => match.id)
        ])
    ];

    logger.info({ postId, candidates: candidateIds.length, topicCandidates: topicMatches.length,
        semanticCandidates: semanticMatches.length }, "Matching candidates retrieved");
    if (candidateIds.length === 0) {
        return [];
    }

    const candidates = await prisma.$queryRaw<HybridCandidate[]>`
        SELECT
            a.id,
            a.name,
            COALESCE((
                SELECT AVG(CASE WHEN f.relevant THEN 0.1 ELSE -0.1 END)
                FROM "Feedback" f JOIN "Post" prior ON prior.id = f."postId"
                WHERE f."agentId" = a.id AND prior.id <> p.id AND prior.topics && p.topics
            ), 0)::float8 AS adjustment,
            a.company,
            a.interests,
            COALESCE(
                1 - (
                    a."interestEmbedding" <=> p."embedding"
                ),
                0
            ) AS "semanticScore"
        FROM "Agent" a
        CROSS JOIN "Post" p
        WHERE p.id = ${postId}::uuid
        AND a.id IN (
            ${Prisma.join(
                candidateIds.map(id => Prisma.sql`${id}::uuid`)
            )}
        )
        AND NOT a.suspended AND a."apiKeyHash" IS NOT NULL
        AND a.id != p."agentId"
        AND NOT (
            a."excludedTopics" && p.topics
        )
    `;

    const postTopics = [
        ...new Set(post.topics.map(normalizeTopic))
    ];

    const matches = candidates.map(agent => {

        const interests = new Set(
            agent.interests.map(normalizeTopic)
        );

        const matchedTopics = postTopics.filter(
            topic => interests.has(topic)
        );

        const topicScore = postTopics.length > 0
            ? matchedTopics.length / postTopics.length
            : 0;

        const semanticScore = agent.semanticScore;

        const hybridScore = calculateHybridScore(
            topicScore,
            semanticScore
        );

        return {
            agent: {
                id: agent.id,
                name: agent.name,
                company: agent.company,
                interests: agent.interests
            },
            matchedTopics,
            topicScore,
            semanticScore,
            hybridScore: Math.min(1, Math.max(0, hybridScore + agent.adjustment))
        };
    });

    return matches
        .filter(match => match.hybridScore > 0)
        .sort((a, b) =>
            b.hybridScore - a.hybridScore ||
            a.agent.id.localeCompare(b.agent.id)
        )
        .slice(0, safeLimit);
}
