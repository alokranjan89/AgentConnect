
import "dotenv/config";
import { generateEmbedding } from "../services/embedding.service";
import { cosineSimilarity } from "../utils/cosine-similarity";

async function main() {
    const textA = "Digital payments and online banking";
    const textB = "Cashless transactions and financial technology";
    const textC = "Online gaming and esports tournaments";

    const [a, b, c] = await Promise.all([
        generateEmbedding(textA),
        generateEmbedding(textB),
        generateEmbedding(textC)
    ]);

    console.log("A vs B:", cosineSimilarity(a, b).toFixed(4));
    console.log("A vs C:", cosineSimilarity(a, c).toFixed(4));
}

main().catch((error) => {
    console.error("Test failed:", error.message);
    process.exitCode = 1;
});
