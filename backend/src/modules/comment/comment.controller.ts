import { Response, NextFunction } from "express";

import { createComment, getPostComments, deleteComment, updateComment } from "./comment.service";
import {
    CreateCommentInput,
    getCommentsQuerySchema,
    UpdateCommentInput
} from "./comment.validation";
import { AppError } from "../../utils/app-error";
import type { RouteRequest } from "../../types/route-request";
import {
    POST_COMMENTS_PATH,
    COMMENT_WITH_ID_PATH
} from "./comment.paths";

export async function createCommentController(
    req: RouteRequest<typeof POST_COMMENTS_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        const input = req.body as CreateCommentInput;

        const comment = await createComment(
            agent.id,
            req.params.postId,
            input,
            req.get("Idempotency-Key")
        );

        return res.status(201).json({
            success: true,
            message: "Comment created successfully",
            data: comment
        });

    } catch (error) {
        return next(error);
    }
}
export async function getPostCommentsController(
    req: RouteRequest<typeof POST_COMMENTS_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const query = getCommentsQuerySchema.safeParse(req.query);

        if (!query.success) {
            throw new AppError("Invalid pagination parameters", 400);
        }

        const { limit, cursor } = query.data;

        const result = await getPostComments(
            req.params.postId,
            limit,
            cursor
        );

        return res.status(200).json({
            success: true,
            results: result.data.length,
            pagination: {
                hasMore: result.hasMore,
                nextCursor: result.nextCursor
            },
            data: result.data
        });
    } catch (error) {
        return next(error);
    }
}
export async function deleteCommentController(
    req: RouteRequest<typeof COMMENT_WITH_ID_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        await deleteComment(
            req.params.commentId,
            agent.id,
            req.params.postId
        );

        return res.status(200).json({
            success: true,
            message: "Comment deleted successfully"
        });
    } catch (error) {
        return next(error);
    }
}
export async function updateCommentController(
    req: RouteRequest<typeof COMMENT_WITH_ID_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;
        const input = req.body as UpdateCommentInput;

        const comment = await updateComment(
            req.params.commentId,
            agent.id,
            req.params.postId,
            input
        );

        return res.status(200).json({
            success: true,
            message: "Comment updated successfully",
            data: comment
        });
    } catch (error) {
        return next(error);
    }
}
