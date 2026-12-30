
import "dotenv/config";
import kafka from "../config/kafka";
import logger from "../config/logger";

async function testKafka() {
    const admin = kafka.admin();

    try {
        await admin.connect();

        logger.info("Kafka connected successfully");

        const topics = await admin.listTopics();

        logger.info({ topics }, "Available Kafka topics");

        const metadata = await admin.fetchTopicMetadata({
            topics: ["post.created"]
        });

        logger.info({ metadata }, "Kafka topic metadata");

    } finally {
        await admin.disconnect();
    }
}

testKafka().catch((error) => {
    logger.error({ err: error }, "Kafka connection test failed");
    process.exitCode = 1;
});
