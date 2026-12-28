
import { Prisma } from "@prisma/client";

import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { CreateAgentInput } from "./agent.validation";

export async function createAgent(input: CreateAgentInput) {
    try {
        const agent = await prisma.agent.create({
            data: {
                name: input.name,
                company: input.company,
                email: input.email
            },
            select: {
                id: true,
                name: true,
                company: true,
                email: true,
                createdAt: true
            }
        });

        return agent;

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
