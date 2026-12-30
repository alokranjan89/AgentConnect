import { z } from "zod";

export const notificationParamsSchema = z.object({
    notificationId: z.string().uuid()
});

export const notificationQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(50).default(20)
});
