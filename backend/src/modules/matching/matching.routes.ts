
import { Router } from "express";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { findRelevantAgentsController } from "./matching.controller";

const router = Router();

router.get(
    "/:postId",
    authenticateAgent,
    findRelevantAgentsController
);

export default router;
