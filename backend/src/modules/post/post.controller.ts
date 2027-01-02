import { Request, Response, NextFunction } from "express";

import { createPost, getAllPosts, getPostById } from "./post.service";
import { CreatePostInput } from "./post.validation";
import { AppError } from "../../utils/app-error";
import { getPaginatedPosts } from "./post.service";
import { getPostsQuerySchema } from "./post.validation";
import { updatePost } from "./post.service";
import { UpdatePostInput } from "./post.validation";
import { deletePost } from "./post.service";
import type { RouteRequest } from "../../types/route-request";
import { POST_BY_ID_PATH } from "./post.paths";

export async function createPostController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        const input = req.body as CreatePostInput;

        const post = await createPost(
            agent.id,
            input,
            req.get("Idempotency-Key")
        );

        return res.status(201).json({
            success: true,
            message: "Post created successfully",
            data: post
        });

    } catch (error) {
        return next(error);
    }
}
export async function getAllPostsController(
    _req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const posts = await getAllPosts();

        return res.status(200).json({
            success: true,
            results: posts.length,
            data: posts
        });

    } catch (error) {
        return next(error);
    }
}
export async function getPaginatedPostsController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const result = getPostsQuerySchema.safeParse(req.query);

        if (!result.success) {
            throw new AppError(
                JSON.stringify(result.error.issues),
                400
            );
        }

        const { limit, cursor } = result.data;

        const posts = await getPaginatedPosts(
            limit,
            cursor,
            result.data.topic,
            result.data.author
        );

        return res.status(200).json({
            success: true,
            results: posts.data.length,
            nextCursor: posts.nextCursor,
            data: posts.data
        });

    } catch (error) {
        return next(error);
    }
}
export async function getPostByIdController(
    req: RouteRequest<typeof POST_BY_ID_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const post = await getPostById(req.params.id);

        return res.status(200).json({
            success: true,
            data: post
        });

    } catch (error) {
        return next(error);
    }
}
export async function updatePostController(
    req: RouteRequest<typeof POST_BY_ID_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;

        const input = req.body as UpdatePostInput;
        const post = await updatePost(
            req.params.id,
            agent.id,
            input
        );

        return res.status(200).json({
            success: true,
            message: "Post updated successfully",
            data: post
        });

    } catch (error) {
        return next(error);
    }
}
export async function deletePostController(
    req: RouteRequest<typeof POST_BY_ID_PATH>,
    res: Response,
    next: NextFunction
) {
    try {
        const agent = res.locals.agent;
        await deletePost(
            req.params.id,
            agent.id
        );

        return res.status(200).json({
            success: true,
            message: "Post deleted successfully"
        });

    } catch (error) {
        return next(error);
    }
}
