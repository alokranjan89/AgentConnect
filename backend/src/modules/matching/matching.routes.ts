
import { Router } from "express";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { findRelevantAgentsController } from "./matching.controller";
import {
    getSemanticMatchesController
} from "./matching.controller";
const router = Router();
import { getHybridMatchesController } from "./matching.controller";
router.get(
    "/:postId",
    authenticateAgent,
    findRelevantAgentsController
);
import { validateParams } from "../../middleware/validate-params";
import { matchingParamsSchema } from "./matching.validation";
router.get(
    "/:postId/semantic",
    authenticateAgent,
    getSemanticMatchesController
);
router.get(
    "/:postId/hybrid",
    authenticateAgent,
    validateParams(matchingParamsSchema),
    getHybridMatchesController
);
export default router;
