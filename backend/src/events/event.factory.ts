
import { randomUUID } from "node:crypto";
import { BaseEvent, PostCreatedEvent } from "./event.types";

export function createEvent<TType extends string, TPayload>(
    eventType: TType,
    payload: TPayload
): BaseEvent<TType, TPayload> {
    return {
        eventId: randomUUID(),
        eventType,
        version: 1,
        occurredAt: new Date().toISOString(),
        payload
    };
}

export function createPostCreatedEvent(
    postId: string,
    agentId: string
): PostCreatedEvent {
    return createEvent("post.created", {
        postId,
        agentId
    });
}
