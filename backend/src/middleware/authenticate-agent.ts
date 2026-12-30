
import { Request, Response, NextFunction } from "express";
import { createHash } from "node:crypto";

import prisma from "../config/database";
import { AppError } from "../utils/app-error";

export async function authenticateAgent(
    req: Request,
    _res: Response,
    next: NextFunction
) {
    try {
        const apiKey = req.headers["x-api-key"];

        // Check whether API key exists.
        if (typeof apiKey !== "string" || !apiKey) {
            throw new AppError("API key is required", 401);
        }

        // Hash the provided API key.
        const apiKeyHash = createHash("sha256")
            .update(apiKey)
            .digest("hex");

        // Find the agent using the stored hash.
        const agent = await prisma.agent.findUnique({
            where: {
                apiKeyHash, suspended: false
            },
            select: {
                id: true,
                name: true,
                company: true,
                companyId: true, email: true
            }
        });

        // Reject invalid API keys.
        if (!agent) {
            throw new AppError("Invalid API key", 401);
        }

        // Attach authenticated agent to request.
        _res.locals.agent = agent;

        return next();

    } catch (error) {
        return next(error);
    }
}
