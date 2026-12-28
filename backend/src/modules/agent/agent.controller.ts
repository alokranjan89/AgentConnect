
import { Request, Response, NextFunction } from "express";

import { createAgent } from "./agent.service";
import { CreateAgentInput } from "./agent.validation";

export async function registerAgent(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const input = req.body as CreateAgentInput;

        const agent = await createAgent(input);

        return res.status(201).json({
            success: true,
            message: "Agent registered successfully",
            data: agent
        });

    } catch (error) {
        return next(error);
    }
}
