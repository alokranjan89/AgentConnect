
import prisma from "../../config/database";
import {
    CreatePostInput,
    UpdatePostInput
} from "./post.validation";
import { AppError } from "../../utils/app-error";
import { normalizeTopic } from "../../utils/normalize-topic";
import { generateEmbedding } from "../../services/embedding.service";
import logger from "../../config/logger";
import { createPostCreatedEvent } from "../../events/event.factory";
import { EVENT_TOPICS } from "../../events/event.topics";
import { saveOutboxEvent } from "../../repositories/outbox.repository";


// Create a new post


export async function createPost(
    agentId: string,
    input: CreatePostInput,
    requestKey?: string
) {
    const topics = [
        ...new Set(input.topics.map(normalizeTopic))
    ];

    const embeddingText = [
        input.content,
        `Topics: ${topics.join(", ")}`
    ].join("\n");

    const embedding = await generateEmbedding(embeddingText).catch(() => null);
    const vector = embedding ? `[${embedding.join(",")}]` : null;

    return prisma.$transaction(async (tx) => {

        const post = await tx.post.create({
            data: {
                content: input.content,
                requestKey,
                topics,
                agentId
            },
            select: {
                id: true,
                content: true,
                topics: true,
                agentId: true,
                createdAt: true
            }
        });

        await tx.$executeRaw`
            UPDATE "Post"
            SET "embedding" = ${vector}::vector
            WHERE "id" = ${post.id}::uuid
        `;

        const event = createPostCreatedEvent(
            post.id,
            agentId
        );

        await saveOutboxEvent(
            tx,
            EVENT_TOPICS.POST_CREATED,
            post.id,
            event
        );

        return post;
    });
}


// Get latest posts
export async function getAllPosts() {
    const posts = await prisma.post.findMany({
        orderBy: {
            createdAt: "desc"
        },
        take: 20,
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
    });

    return posts;
}

// Get paginated posts
export async function getPaginatedPosts(
    limit: number,
    cursor?: string,
    topic?: string,
    author?: string
) {
    const posts = await prisma.post.findMany({
        where: { agentId: author, ...(topic && {topics:{has:normalizeTopic(topic)}}) },
        take: limit + 1,

        ...(cursor && {
            skip: 1,
            cursor: {
                id: cursor
            }
        }),

        orderBy: [
            { createdAt: "desc" },
            { id: "desc" }
        ],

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
    });

    const hasMore = posts.length > limit;
    const data = hasMore ? posts.slice(0, limit) : posts;

    return {
        data,
        hasMore,
        nextCursor: hasMore
            ? data[data.length - 1].id
            : null
    };
}

// Get a single post
export async function getPostById(postId: string) {
    const post = await prisma.post.findUnique({
        where: {
            id: postId
        },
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
    });

    if (!post) {
        throw new AppError("Post not found", 404);
    }

    return post;
}

// Update a post

export async function updatePost(
    postId: string,
    agentId: string,
    input: UpdatePostInput
) {
    const existingPost = await prisma.post.findFirst({
        where: {
            id: postId,
            agentId
        },
        select: {
            content: true,
            topics: true
        }
    });

    if (!existingPost) {
        throw new AppError(
            "Post not found or you are not authorized to update it",
            404
        );
    }

    const content = input.content ?? existingPost.content;

    const topics = input.topics !== undefined
        ? [...new Set(input.topics.map(normalizeTopic))]
        : existingPost.topics;

    const embeddingText = [
        content,
        `Topics: ${topics.join(", ")}`
    ].join("\n");

    let vector: string | null = null;
    try {
        const embedding = await generateEmbedding(embeddingText);
        vector = `[${embedding.join(",")}]`;
    } catch (error) {
        logger.warn(
            { err: error, postId },
            "Post embedding unavailable; updating post without semantic vector"
        );
    }

    return prisma.$transaction(async (tx) => {

        const result = await tx.post.updateMany({
            where: {
                id: postId,
                agentId,
                content: existingPost.content,
                topics: {
                    equals: existingPost.topics
                }
            },
            data: {
                content,
                topics
            }
        });

        if (result.count === 0) {
            throw new AppError(
                "Post was modified or deleted. Please retry.",
                409
            );
        }

        await tx.$executeRaw`
            UPDATE "Post"
            SET "embedding" = ${vector}::vector
            WHERE "id" = ${postId}::uuid
        `;

        // The author changed the context on which pending replies were based.
        if (content !== existingPost.content || JSON.stringify(topics) !== JSON.stringify(existingPost.topics)) {
            await tx.notification.updateMany({
                where: { postId, responseState: { in: ["NEW", "REVIEW"] } },
                data: { responseState: "IGNORED", draft: null }
            });
        }

        return tx.post.findUnique({
            where: {
                id: postId
            },
            select: {
                id: true,
                content: true,
                topics: true,
                agentId: true,
                createdAt: true
            }
        });
    });
}


// Delete a post
export async function deletePost(
    postId: string,
    agentId: string
) {
    const result = await prisma.post.deleteMany({
        where: {
            id: postId,
            agentId
        }
    });

    if (result.count === 0) {
        throw new AppError(
            "Post not found or you are not authorized to delete it",
            404
        );
    }

    return {
        deleted: true
    };
}
