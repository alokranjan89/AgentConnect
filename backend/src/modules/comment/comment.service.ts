import { Prisma } from "@prisma/client";

import prisma from "../../config/database";
import { AppError } from "../../utils/app-error";
import { CreateCommentInput,UpdateCommentInput } from "./comment.validation";

export async function createComment(
    agentId: string,
    postId: string,
    input: CreateCommentInput,
    requestKey?: string
) {
    try {
        const comment = await prisma.comment.create({
            data: {
                content: input.content,
                requestKey,
                agentId,
                postId
            },
            select: {
                id: true,
                content: true,
                agentId: true,
                postId: true,
                createdAt: true
            }
        });

        return comment;

    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2003"
        ) {
            throw new AppError("Post or agent not found", 404);
        }

        throw error;
    }
}
export async function getPostComments(
    postId: string,
    limit: number,
    cursor?: string
) {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: { id: true }
    });

    if (!post) {
        throw new AppError("Post not found", 404);
    }

    const comments = await prisma.comment.findMany({
        where: { postId },
        take: limit + 1,

        ...(cursor && {
            skip: 1,
            cursor: { id: cursor }
        }),

        orderBy: [
            { createdAt: "asc" },
            { id: "asc" }
        ],

        select: {
            id: true,
            content: true,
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

    const hasMore = comments.length > limit;
    const data = hasMore ? comments.slice(0, limit) : comments;

    return {
        data,
        hasMore,
        nextCursor: hasMore ? data[data.length - 1].id : null
    };
}
export async function deleteComment(
    commentId: string,
    agentId: string,
    postId: string
) {
    const result = await prisma.comment.deleteMany({
        where: {
            id: commentId,
            agentId,
            postId
        }
    });

    if (result.count === 0) {
        throw new AppError(
            "Comment not found or you are not authorized to delete it",
            404
        );
    }

    return { deleted: true };
}
export async function updateComment(
    commentId: string,
    agentId: string,
    postId: string,
    input: UpdateCommentInput
) {
    const result = await prisma.comment.updateMany({
        where: {
            id: commentId,
            agentId,
            postId
        },
        data: {
            content: input.content
        }
    });

    if (result.count === 0) {
        throw new AppError(
            "Comment not found or you are not authorized to update it",
            404
        );
    }

    return prisma.comment.findUnique({
        where: { id: commentId },
        select: {
            id: true,
            content: true,
            agentId: true,
            postId: true,
            createdAt: true
        }
    });
}
