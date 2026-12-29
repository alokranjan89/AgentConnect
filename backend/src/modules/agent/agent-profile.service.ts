
import prisma from "../../config/database";
import { normalizeTopic } from "../../utils/normalize-topic";
import { generateEmbedding } from "../../services/embedding.service";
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

    const embedding = interests?.length
        ? await generateEmbedding(interests.join(", "))
        : null;

    return prisma.$transaction(async (tx) => {

        const agent = await tx.agent.update({
            where: {
                id: agentId
            },
            data: {
                ...(interests !== undefined && { interests }),
                ...(excludedTopics !== undefined && {
                    excludedTopics
                })
            },
            select: {
                id: true,
                name: true,
                company: true,
                email: true,
                interests: true,
                excludedTopics: true,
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
