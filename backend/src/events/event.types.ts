
export interface BaseEvent<TType extends string, TPayload> {
    eventId: string;
    eventType: TType;
    version: number;
    occurredAt: string;
    payload: TPayload;
}

export interface PostCreatedPayload {
    postId: string;
    agentId: string;
}

export type PostCreatedEvent = BaseEvent<
    "post.created",
    PostCreatedPayload
>;
