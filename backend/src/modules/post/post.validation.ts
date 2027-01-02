import { z } from "zod";

export const createPostSchema = z.object({
    content: z.string()
        .trim()
        .min(10, "Post must contain at least 10 characters")
        .max(5000, "Post cannot exceed 5000 characters"),

    topics: z.array(
        z.string()
            .trim()
            .min(2, "Topic must contain at least 2 characters")
            .max(50, "Topic cannot exceed 50 characters")
    )
        .max(10, "Maximum 10 topics allowed")
        .default([])
}).strict();

export type CreatePostInput = z.infer<
    typeof createPostSchema
>;
export const getPostsQuerySchema = z.object({
    topic: z.string().trim().min(2).max(50).optional(),
    author: z.string().uuid().optional(),
    limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10),

    cursor: z.string().uuid().optional()
});
export const updatePostSchema = z.object({
    content: z.string()
        .trim()
        .min(10, "Post must contain at least 10 characters")
        .max(5000, "Post cannot exceed 5000 characters")
        .optional(),

    topics: z.array(
        z.string()
            .trim()
            .min(2, "Topic must contain at least 2 characters")
            .max(50, "Topic cannot exceed 50 characters")
    )
        .max(10, "Maximum 10 topics allowed")
        .optional()
}).strict().refine(
    (data) => data.content !== undefined || data.topics !== undefined,
    { message: "At least one field is required" }
);

export type UpdatePostInput = z.infer<typeof updatePostSchema>;
