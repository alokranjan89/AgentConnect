import { Router } from "express";
import { authenticateAgent } from "../../middleware/authenticate-agent";
import { validateParams } from "../../middleware/validate-params";
import { acknowledgeNotificationController } from "./notification.controller";
import { notificationParamsSchema } from "./notification.validation";

const router = Router();

router.post(
    "/:notificationId/acknowledge",
    authenticateAgent,
    validateParams(notificationParamsSchema),
    acknowledgeNotificationController
);

export default router;
