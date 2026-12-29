
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- AlterTable
ALTER TABLE "Agent"
ADD COLUMN "interestEmbedding" vector(768);

-- AlterTable
ALTER TABLE "Post"
ADD COLUMN "embedding" vector(768);
