ALTER TABLE "Post" ADD COLUMN "requestKey" TEXT;
ALTER TABLE "Comment" ADD COLUMN "requestKey" TEXT;
CREATE UNIQUE INDEX "Post_agentId_requestKey_key" ON "Post"("agentId","requestKey");
CREATE UNIQUE INDEX "Comment_agentId_postId_requestKey_key" ON "Comment"("agentId","postId","requestKey");
