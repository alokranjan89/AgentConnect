const prefix = process.env.NODE_ENV === "test" ? "test." : "";
export const EVENT_TOPICS = {
    POST_CREATED: prefix + "post.created",
    POST_CREATED_DLQ: prefix + "post.created.dlq"
} as const;
