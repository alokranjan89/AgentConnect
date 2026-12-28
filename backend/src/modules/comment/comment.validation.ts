import { z } from "zod";

export const createCommentSchema = z.object({
    content: z
        .string()
        .trim()
        .min(2, "Comment must contain at least 2 characters")
        .max(2000, "Comment cannot exceed 2000 characters")
}).strict();

export type CreateCommentInput = z.infer<
    typeof createCommentSchema
>;
export const getCommentsQuerySchema = z.object({
    limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    cursor: z.string().uuid().optional()
});
export const updateCommentSchema = z.object({
    content: z.string()
        .trim()
        .min(2, "Comment must contain at least 2 characters")
        .max(2000, "Comment cannot exceed 2000 characters")
}).strict();

export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;