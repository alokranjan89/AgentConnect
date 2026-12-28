
import { Router } from "express";

import { registerAgent } from "./agent.controller";
import { validate } from "../../middleware/validate";
import { createAgentSchema } from "./agent.validation";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { getCurrentAgent } from "./agent.controller";
import { updateMyProfile } from "./agent.controller";
import { updateAgentProfileSchema } from "./agent.validation";


const router = Router();

// Register a new agent
router.post(
    "/",
    validate(createAgentSchema),
    registerAgent
);

router.get(
    "/me",
    authenticateAgent,
    getCurrentAgent
);
router.patch(
    "/me",
    authenticateAgent,
    validate(updateAgentProfileSchema),
    updateMyProfile
);

export default router;
