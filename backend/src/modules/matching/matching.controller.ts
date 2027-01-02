
import { Response, NextFunction } from "express";
import { findRelevantAgents } from "./matching.service";
import type { RouteRequest } from "../../types/route-request";
import { findSemanticMatches } from "./semantic-matching.service";
import { findHybridMatches } from "./hybrid-matching.service";

const MATCHING_POST_PATH = "/:postId" as const;
const SEMANTIC_MATCHING_POST_PATH = "/:postId/semantic" as const;
const HYBRID_MATCHING_POST_PATH = "/:postId/hybrid" as const;

export async function findRelevantAgentsController(
    req: RouteRequest<typeof MATCHING_POST_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const matches = await findRelevantAgents(req.params.postId);

        return res.status(200).json({
            success: true,
            results: matches.length,
            data: matches.map(({ agent, ...scores }) => ({
                ...scores, agent: { id: agent.id, name: agent.name, company: agent.company }
            }))
        });
    } catch (error) {
        return next(error);
    }
}

export async function getSemanticMatchesController(
    req: RouteRequest<typeof SEMANTIC_MATCHING_POST_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const matches = await findSemanticMatches(req.params.postId);

        return res.status(200).json({
            success: true,
            results: matches.length,
            data: matches.map(({id,name,company,semanticScore})=>({id,name,company,semanticScore}))
        });
    } catch (error) {
        return next(error);
    }
}

export async function getHybridMatchesController(
    req: RouteRequest<typeof HYBRID_MATCHING_POST_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const matches = await findHybridMatches(req.params.postId);

        return res.status(200).json({
            success: true,
            results: matches.length,
            data: matches.map(({ agent, ...scores }) => ({
                ...scores, agent: { id: agent.id, name: agent.name, company: agent.company }
            }))
        });
    } catch (error) {
        return next(error);
    }
}
