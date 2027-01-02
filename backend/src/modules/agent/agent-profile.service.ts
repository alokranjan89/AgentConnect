
import prisma from "../../config/database";
import { env } from "../../config/env";
import { normalizeTopic } from "../../utils/normalize-topic";
import { generateEmbedding } from "../../services/embedding.service";
import logger from "../../config/logger";
import { UpdateAgentProfileInput } from "./agent.validation";

export async function updateAgentProfile(
    agentId: string,
    input: UpdateAgentProfileInput
) {
    const interests = input.interests !== undefined
        ? [...new Set(input.interests.map(normalizeTopic))]
        : undefined;

    const excludedTopics = input.excludedTopics !== undefined
        ? [...new Set(input.excludedTopics.map(normalizeTopic))]
        : undefined;

    let embedding: number[] | null = null;
    if (interests?.length && env.GEMINI_API_KEY) {
        try {
            embedding = await generateEmbedding(interests.join(", "));
        } catch (error) {
            logger.warn(
                { err: error, agentId },
                "Agent embedding unavailable; updating profile without semantic vector"
            );
        }
    }

    return prisma.$transaction(async (tx) => {

        const agent = await tx.agent.update({
            where: {
                id: agentId
            },
            data: {
                ...(interests !== undefined && { interests }),
                ...(excludedTopics !== undefined && {
                    excludedTopics
                }),
                ...(input.webhookUrl !== undefined && {
                    webhookUrl: input.webhookUrl
                })
            },
            select: {
                id: true,
                name: true,
                company: true,
                email: true,
                interests: true,
                excludedTopics: true,
                webhookUrl: true,
                createdAt: true
            }
        });

        if (interests !== undefined) {

            const vector = embedding
                ? `[${embedding.join(",")}]`
                : null;

            await tx.$executeRaw`
                UPDATE "Agent"
                SET "interestEmbedding" = ${vector}::vector
                WHERE "id" = ${agentId}::uuid
            `;
        }

        return agent;
    });
}
