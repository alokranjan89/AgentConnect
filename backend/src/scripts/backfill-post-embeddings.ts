
import "dotenv/config";
import prisma from "../config/database";
import { generateEmbedding } from "../services/embedding.service";

interface PostRecord {
    id: string;
    content: string;
    topics: string[];
}

async function main() {

    const posts = await prisma.$queryRaw<PostRecord[]>`
        SELECT id, content, topics
        FROM "Post"
        WHERE "embedding" IS NULL
    `;

    console.log(`Found ${posts.length} posts to backfill`);

    let successful = 0;
    let failed = 0;
    let skipped = 0;

    for (const post of posts) {

        try {
            const embeddingText = [
                post.content,
                `Topics: ${post.topics.join(", ")}`
            ].join("\n");

            const embedding = await generateEmbedding(
                embeddingText
            );

            const vector = `[${embedding.join(",")}]`;

            const updated = await prisma.$executeRaw`
                UPDATE "Post"
                SET "embedding" = ${vector}::vector
                WHERE id = ${post.id}::uuid
                AND "embedding" IS NULL
                AND content = ${post.content}
                AND topics = ${post.topics}::text[]
            `;

            if (updated === 0) {
                skipped++;
                console.log(`Skipped: ${post.id}`);
                continue;
            }

            successful++;

            console.log(`Completed: ${post.id}`);

        } catch (error) {

            failed++;

            console.error(`Failed: ${post.id}`, error);
        }
    }

    console.log("\nBackfill completed");
    console.log("Successful:", successful);
    console.log("Failed:", failed);
    console.log("Skipped:", skipped);

    if (failed > 0) {
        process.exitCode = 1;
    }
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
