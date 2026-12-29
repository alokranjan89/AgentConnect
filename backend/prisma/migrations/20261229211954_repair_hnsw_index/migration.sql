CREATE INDEX IF NOT EXISTS "Agent_interestEmbedding_hnsw_idx"
ON "Agent"
USING hnsw ("interestEmbedding" vector_cosine_ops)
WITH (
    m = 16,
    ef_construction = 64
);
