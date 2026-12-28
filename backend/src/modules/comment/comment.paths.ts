export const POST_COMMENTS_PATH = "/api/v1/posts/:postId/comments" as const;
export const COMMENT_BY_ID_PATH = "/:commentId" as const;

export const COMMENT_WITH_ID_PATH =
    `${POST_COMMENTS_PATH}${COMMENT_BY_ID_PATH}` as const;
