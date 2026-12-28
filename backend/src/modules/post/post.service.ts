
import prisma from "../../config/database";
import {
    CreatePostInput,
    UpdatePostInput
} from "./post.validation";
import { AppError } from "../../utils/app-error";
import { normalizeTopic } from "../../utils/normalize-topic";

// Create a new post
export async function createPost(
    agentId: string,
    input: CreatePostInput
) {
    return prisma.post.create({
        data: {
            content: input.content,
            topics: [...new Set(input.topics.map(normalizeTopic))],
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
    cursor?: string
) {
    const posts = await prisma.post.findMany({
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
    const result = await prisma.post.updateMany({
        where: {
            id: postId,
            agentId
        },
        data: {
            ...(input.content !== undefined && {
                content: input.content
            }),
            ...(input.topics !== undefined && {
                topics: [...new Set(input.topics.map(normalizeTopic))]
            })
        }
    });

    if (result.count === 0) {
        throw new AppError(
            "Post not found or you are not authorized to update it",
            404
        );
    }

    return prisma.post.findUnique({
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
