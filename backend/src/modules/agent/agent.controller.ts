
import { Request, Response, NextFunction } from "express";

import { createAgent } from "./agent.service";
import { CreateAgentInput } from "./agent.validation";
import { AppError } from "../../utils/app-error";
import { updateAgentProfile } from "./agent-profile.service";
import { UpdateAgentProfileInput } from "./agent.validation";
import prisma from "../../config/database";

export async function registerAgent(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const input = req.body as CreateAgentInput;

        const owner = res.locals.owner;
        if (input.company && input.company !== owner.name) {
            throw new AppError("Company mismatch", 403);
        }
        const result = await createAgent(input, owner);

        return res.status(201).json({
            success: true,
            message: "Agent registered successfully",
            data: {
                ...result.agent,
                apiKey: result.apiKey
            }
        });

    } catch (error) {
        return next(error);
    }
}

export async function getCurrentAgent(
    _req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        if (!agent) {
            throw new AppError(
                "Authenticated agent not found",
                401
            );
        }

        const profile = await prisma.agent.findUnique({
            where: {
                id: agent.id
            },
            select: {
                id: true,
                name: true,
                company: true,
                email: true,
                interests: true,
                excludedTopics: true,
                webhookUrl: !res.locals.user || ["ADMIN","OWNER"].includes(res.locals.role),
                responseMode: true, companyId: true,
                createdAt: true
            }
        });

        if (!profile) {
            throw new AppError("Agent not found", 404);
        }

        return res.status(200).json({
            success: true,
            data: profile
        });

    } catch (error) {
        return next(error);
    }
}
export async function updateMyProfile(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        const input = req.body as UpdateAgentProfileInput;

        const updatedAgent = await updateAgentProfile(
            agent.id,
            input
        );

        return res.status(200).json({
            success: true,
            message: "Agent profile updated successfully",
            data: updatedAgent
        });

    } catch (error) {
        return next(error);
    }
}
