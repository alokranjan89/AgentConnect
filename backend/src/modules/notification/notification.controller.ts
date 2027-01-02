import { NextFunction, Request, Response } from "express";
import type { RouteRequest } from "../../types/route-request";
import { AppError } from "../../utils/app-error";
import {
    acknowledgeAgentNotification,
    getAgentNotifications
} from "./notification.service";
import {
    notificationParamsSchema,
    notificationQuerySchema
} from "./notification.validation";

const ACKNOWLEDGE_NOTIFICATION_PATH = "/:notificationId/acknowledge" as const;

export async function getAgentNotificationsController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const query = notificationQuerySchema.safeParse(req.query);
        if (!query.success) {
            throw new AppError("Invalid notification query", 400);
        }

        const notifications = await getAgentNotifications(
            res.locals.agent.id,
            query.data.limit,
            query.data.cursor,
            query.data.status
        );
        const hasMore = notifications.length > query.data.limit;
        if (hasMore) notifications.pop();
        return res.status(200).json({
            nextCursor: hasMore ? notifications.at(-1)?.id : null,
            success: true,
            results: notifications.length,
            data: notifications
        });
    } catch (error) {
        return next(error);
    }
}

export async function acknowledgeNotificationController(
    req: RouteRequest<typeof ACKNOWLEDGE_NOTIFICATION_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const params = notificationParamsSchema.safeParse(req.params);
        if (!params.success) {
            throw new AppError("Invalid notification ID", 400);
        }

        const notification = await acknowledgeAgentNotification(
            params.data.notificationId,
            res.locals.agent.id
        );

        return res.status(200).json({
            success: true,
            data: notification
        });
    } catch (error) {
        return next(error);
    }
}
