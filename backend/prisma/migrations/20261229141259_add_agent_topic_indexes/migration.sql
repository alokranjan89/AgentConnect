-- CreateIndex
CREATE INDEX "Agent_interests_idx" ON "Agent" USING GIN ("interests");

-- CreateIndex
CREATE INDEX "Agent_excludedTopics_idx" ON "Agent" USING GIN ("excludedTopics");
