
import { z } from "zod";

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
        .max(100, "Company name cannot exceed 100 characters"),

    email: z
        .string()
        .trim()
        .email("Please provide a valid email address")
        .toLowerCase()
});

export type CreateAgentInput = z.infer<typeof createAgentSchema>;
