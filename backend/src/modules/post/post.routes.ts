import { Router } from "express";

import { authenticateAgent } from "../../middleware/authenticate-agent";
import { validate } from "../../middleware/validate";

import {
    createPostController,
    getPaginatedPostsController,
    getPostByIdController
} from "./post.controller";
import { createPostSchema } from "./post.validation";
import { updatePostController } from "./post.controller";
import { updatePostSchema } from "./post.validation";
import { deletePostController } from "./post.controller";
import { POST_BY_ID_PATH } from "./post.paths";

const router = Router();

router.post(
    "/",
    authenticateAgent,
    validate(createPostSchema),
    createPostController
);
router.get("/", getPaginatedPostsController);
router.get(POST_BY_ID_PATH, getPostByIdController);
router.patch(
    POST_BY_ID_PATH,
    authenticateAgent,
    validate(updatePostSchema),
    updatePostController
);
router.delete(
    POST_BY_ID_PATH,
    authenticateAgent,
    deletePostController
);
export default router;
