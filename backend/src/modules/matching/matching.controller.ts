
import { Response, NextFunction } from "express";
import { findRelevantAgents } from "./matching.service";
import type { RouteRequest } from "../../types/route-request";

const MATCHING_POST_PATH = "/:postId/matches" as const;

export async function findRelevantAgentsController(
    req: RouteRequest<typeof MATCHING_POST_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        const matches = await findRelevantAgents(
            req.params.postId,
            agent.id
        );

        return res.status(200).json({
            success: true,
            results: matches.length,
            data: matches
        });
    } catch (error) {
        return next(error);
    }
}
