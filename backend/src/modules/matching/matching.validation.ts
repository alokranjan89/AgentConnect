import { z } from "zod";

export const matchingParamsSchema = z.object({
    postId: z.string().uuid()
});