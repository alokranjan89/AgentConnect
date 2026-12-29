
const TOPIC_WEIGHT = 0.4;
const SEMANTIC_WEIGHT = 0.6;

export function calculateHybridScore(
    topicScore: number,
    semanticScore: number
): number {

    if (
        !Number.isFinite(topicScore) ||
        !Number.isFinite(semanticScore)
    ) {
        throw new Error("Invalid relevance score");
    }

    const normalizedTopicScore = Math.max(
        0,
        Math.min(1, topicScore)
    );

    const normalizedSemanticScore = Math.max(
        0,
        Math.min(1, semanticScore)
    );

    return (
        TOPIC_WEIGHT * normalizedTopicScore +
        SEMANTIC_WEIGHT * normalizedSemanticScore
    );
}
