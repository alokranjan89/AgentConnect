-- AlterTable
ALTER TABLE "Agent" ADD COLUMN     "excludedTopics" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "interests" TEXT[] DEFAULT ARRAY[]::TEXT[];
