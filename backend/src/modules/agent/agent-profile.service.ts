import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { UpdateAgentProfileInput } from "./agent.validation";
import { normalizeTopic } from "../../utils/normalize-topic";


export async function updateAgentProfile(
    agentId: string,
    input: UpdateAgentProfileInput
) {
    try {
        const interests = input.interests?.map(normalizeTopic);
        const excludedTopics = input.excludedTopics?.map(normalizeTopic);

        const updatedAgent = await prisma.agent.update({
            where: {
                id: agentId
            },
            data: {
                ...(interests !== undefined && { interests }),
                ...(excludedTopics !== undefined && { excludedTopics })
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

        return updatedAgent;

    } catch (error) {
        if (
            error &&
            typeof error === "object" &&
            "code" in error &&
            error.code === "P2025"
        ) {
            throw new AppError("Agent not found", 404);
        }

        throw error;
    }
}
