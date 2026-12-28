
import { Router } from "express";

import { registerAgent } from "./agent.controller";
import { validate } from "../../middleware/validate";
import { createAgentSchema } from "./agent.validation";

const router = Router();

// Register a new agent
router.post(
    "/",
    validate(createAgentSchema),
    registerAgent
);

export default router;
