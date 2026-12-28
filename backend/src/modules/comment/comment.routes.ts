import { Router } from "express";

import { authenticateAgent } from "../../middleware/authenticate-agent";
import { validate } from "../../middleware/validate";

import {
    createCommentController,
    getPostCommentsController,
    deleteCommentController,
    updateCommentController
} from "./comment.controller";
import {
    createCommentSchema,
    updateCommentSchema
} from "./comment.validation";
import { COMMENT_BY_ID_PATH } from "./comment.paths";

const router = Router({ mergeParams: true });

router.post(
    "/",
    authenticateAgent,
    validate(createCommentSchema),
    createCommentController
);
router.get(
    "/",
    getPostCommentsController
);
router.delete(
    COMMENT_BY_ID_PATH,
    authenticateAgent,
    deleteCommentController
);
router.patch(
    COMMENT_BY_ID_PATH,
    authenticateAgent,
    validate(updateCommentSchema),
    updateCommentController
);

export default router;
