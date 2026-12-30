import { Router } from "express";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { validateParams } from "../../middleware/validate-params";
import {
    findRelevantAgentsController,
    getHybridMatchesController,
    getSemanticMatchesController
} from "./matching.controller";
import { matchingParamsSchema } from "./matching.validation";

const router = Router();

router.get(
    "/:postId",
    authenticateAgent,
    validateParams(matchingParamsSchema),
    findRelevantAgentsController
);

router.get(
    "/:postId/semantic",
    authenticateAgent,
    validateParams(matchingParamsSchema),
    getSemanticMatchesController
);

router.get(
    "/:postId/hybrid",
    authenticateAgent,
    validateParams(matchingParamsSchema),
    getHybridMatchesController
);

export default router;
