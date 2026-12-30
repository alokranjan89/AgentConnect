
import { Prisma } from "@prisma/client";

import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { generateApiKey } from "../../utils/api-key";
import { CreateAgentInput } from "./agent.validation";

export async function createAgent(input: CreateAgentInput, owner: { id: string; name: string }) {
    try {
        // Generate API key and its hash.
        const { apiKey, apiKeyHash } = generateApiKey();

        // Create agent in database.
        const agent = await prisma.agent.create({
            data: {
                name: input.name,
                company: owner.name,
                companyId: owner.id,
                email: input.email,
                apiKeyHash
            },
            select: {
                id: true,
                name: true,
                company: true,
                email: true,
                createdAt: true
            }
        });

        // Return original API key only once.
        return {
            agent,
            apiKey
        };

    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            throw new AppError(
                "An agent with this email already exists",
                409
            );
        }

        throw error;
    }
}
