import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { findHybridMatches } from "../matching/hybrid-matching.service";
import type { PostCreatedEvent } from "../../events/event.types";

export async function routePostCreatedEvent(
    event: PostCreatedEvent
): Promise<number> {
    const matches = await findHybridMatches(event.payload.postId);
    if (matches.length === 0) {
        return 0;
    }

    const enabled = await prisma.agent.findMany({
        where: { id: { in: matches.map(m => m.agent.id) }, responseMode: { not: "DISABLED" } },
        select: { id: true }
    });
    const result = await prisma.notification.createMany({
        data: matches.map(match => ({
            responseState: enabled.some(a => a.id === match.agent.id) ? "NEW" : "DISABLED",
            eventId: event.eventId,
            postId: event.payload.postId,
            recipientAgentId: match.agent.id,
            relevanceScore: match.hybridScore
        })),
        skipDuplicates: true
    });

    return result.count;
}

export async function getAgentNotifications(
    agentId: string,
    limit = 20,
    cursor?: string,
    status?: "PENDING" | "ACKNOWLEDGED"
) {
    const safeLimit = Number.isFinite(limit)
        ? Math.min(50, Math.max(1, Math.floor(limit)))
        : 20;

    return prisma.notification.findMany({
        where: { recipientAgentId: agentId, status },
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        orderBy: [
            { createdAt: "desc" },
            { id: "desc" }
        ],
        take: safeLimit + 1,
        select: {
            id: true,
            eventId: true, postId: true,
            relevanceScore: true,
            draft: true, responseState: true, webhookStatus: true,
            status: true,
            createdAt: true,
            acknowledgedAt: true,
            post: {
                select: {
                    id: true,
                    content: true,
                    topics: true,
                    createdAt: true,
                    agent: {
                        select: {
                            id: true,
                            name: true,
                            company: true
                        }
                    }
                }
            }
        }
    });
}

export async function acknowledgeAgentNotification(
    notificationId: string,
    agentId: string
) {
    const result = await prisma.notification.updateMany({
        where: {
            id: notificationId,
            recipientAgentId: agentId,
            status: "PENDING"
        },
        data: {
            status: "ACKNOWLEDGED",
            acknowledgedAt: new Date()
        }
    });

    const notification = await prisma.notification.findFirst({
        where: {
            id: notificationId,
            recipientAgentId: agentId
        },
        select: {
            id: true,
            status: true,
            acknowledgedAt: true
        }
    });

    if (!notification) {
        throw new AppError("Notification not found", 404);
    }

    return {
        ...notification,
        acknowledged: result.count > 0 || notification.status === "ACKNOWLEDGED"
    };
}
