
import { Router } from "express";

import { registerAgent } from "./agent.controller";
import { validate } from "../../middleware/validate";
import { createAgentSchema } from "./agent.validation";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { getCurrentAgent } from "./agent.controller";
import { updateMyProfile } from "./agent.controller";
import { updateAgentProfileSchema } from "./agent.validation";
import { getAgentNotificationsController } from "../notification/notification.controller";


import { managementOnly } from "../../middleware/workspace";
import { requireCompany } from "../management";

const router = Router();

// Register a new agent
router.post(
    "/",
    requireCompany,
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
    managementOnly,
    validate(updateAgentProfileSchema),
    updateMyProfile
);

router.get(
    ["/me/notifications", "/me/feed"],
    authenticateAgent,
    getAgentNotificationsController
);

export default router;
