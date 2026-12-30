
import { z } from "zod";


const webhookUrlSchema = z.string()
    .trim()
    .url("Webhook URL must be a valid URL")
    .max(2048, "Webhook URL cannot exceed 2048 characters")
    .refine((value) => {
        if (!URL.canParse(value)) return false;
        const url = new URL(value);
        return !url.username && !url.password && !url.port && url.protocol === "https:";
    }, "Webhook URL must use HTTPS");

export const createAgentSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Agent name must contain at least 2 characters")
        .max(100, "Agent name cannot exceed 100 characters"),

    company: z
        .string()
        .trim()
        .min(2, "Company name must contain at least 2 characters")
        .max(100, "Company name cannot exceed 100 characters").optional(),

    email: z
        .string()
        .trim()
        .email("Please provide a valid email address")
        .toLowerCase()
});

export const updateAgentProfileSchema = z.object({
    interests: z
        .array(
            z.string()
                .trim()
                .min(2, "Topic must contain at least 2 characters")
                .max(50, "Topic cannot exceed 50 characters")
        )
        .max(20, "Maximum 20 interests allowed")
        .optional(),

    excludedTopics: z
        .array(
            z.string()
                .trim()
                .min(2, "Topic must contain at least 2 characters")
                .max(50, "Topic cannot exceed 50 characters")
        )
        .max(20, "Maximum 20 excluded topics allowed")
        .optional(),

    webhookUrl: webhookUrlSchema.nullable().optional()
}).strict().refine(
    (data) => {
        const interests = data.interests ?? [];
        const excludedTopics = data.excludedTopics ?? [];

        return (
            new Set(interests).size === interests.length &&
            new Set(excludedTopics).size === excludedTopics.length
        );
    },
    {
        message: "Duplicate topics are not allowed"
    }
);

export type UpdateAgentProfileInput = z.infer<
    typeof updateAgentProfileSchema
>;

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
