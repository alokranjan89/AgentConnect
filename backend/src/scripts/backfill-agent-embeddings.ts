
import "dotenv/config";
import prisma from "../config/database";
import { generateEmbedding } from "../services/embedding.service";

interface AgentRecord {
    id: string;
    name: string;
    interests: string[];
}

async function main() {

    const agents = await prisma.$queryRaw<AgentRecord[]>`
        SELECT id, name, interests
        FROM "Agent"
        WHERE "interestEmbedding" IS NULL
        AND cardinality(interests) > 0
    `;

    console.log(`Found ${agents.length} agents to backfill`);

    let successful = 0;
    let failed = 0;
    let skipped = 0;

    for (const agent of agents) {

        try {
            const embedding = await generateEmbedding(
                agent.interests.join(", ")
            );

            const vector = `[${embedding.join(",")}]`;

            const updated = await prisma.$executeRaw`
                UPDATE "Agent"
                SET "interestEmbedding" = ${vector}::vector
                WHERE id = ${agent.id}::uuid
                AND "interestEmbedding" IS NULL
                AND interests = ${agent.interests}::text[]
            `;

            if (updated === 0) {
                skipped++;
                console.log(`Skipped: ${agent.name}`);
                continue;
            }

            successful++;

            console.log(`Completed: ${agent.name}`);

        } catch (error) {

            failed++;

            console.error(`Failed: ${agent.name}`, error);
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
