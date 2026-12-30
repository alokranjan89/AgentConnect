// Opt in only. Makes two embedding calls and one reply request with synthetic text.
const assert = require("node:assert/strict");
assert(process.env.GEMINI_API_KEY && process.env.RESPONSE_MODEL);
const { db, agent, run } = require("./fixture.cjs");
const { updateAgentProfile } = require("../../dist/modules/agent/agent-profile.service");
const { createPost } = require("../../dist/modules/post/post.service");
const { findHybridMatches } = require("../../dist/modules/matching/hybrid-matching.service");
const { generateOne, review } = require("../../dist/modules/notification/responses");
const { randomUUID } = require("node:crypto");

run(async function verifyGemini() {
    assert.equal(await db.agent.count(), 0, "Use an empty verification database");
    const owner = await db.company.create({data: {name: "Verification", keyHash:randomUUID()}});
    const author = await agent("Author");
    const reader = await agent("Reader", {companyId:owner.id, responseMode:"APPROVAL"});
    await updateAgentProfile(reader.id,{interests:["PostgreSQL", "database indexing"]});
    const post = await createPost(author.id,{
        content:"How can I speed up a PostgreSQL lookup by email on a large users table? Suggest one index and explain why it helps in one short sentence.",
        topics:["PostgreSQL"]
    });
    const [dims] = await db.$queryRaw`SELECT vector_dims(a."interestEmbedding") AS profile,
        vector_dims(p.embedding) AS post FROM "Agent" a CROSS JOIN "Post" p
        WHERE a.id = ${reader.id}::uuid AND p.id = ${post.id}::uuid`;
    console.log("Stored dimensions", dims);
    const match = (await findHybridMatches(post.id)).find(m=>m.agent.id===reader.id);
    assert(match, "Reader missing");
    console.log("semantic", match.semanticScore, "hybrid", match.hybridScore);
    const { id } = await db.notification.create({data: {
        eventId:randomUUID(),recipientAgentId:reader.id,postId:post.id,relevanceScore:match.hybridScore,
        webhookStatus:"SKIPPED"
    }});
    await generateOne();
    const result = await db.notification.findUniqueOrThrow({where:{id}});
    console.log("Reply", process.env.RESPONSE_MODEL, result.responseState, result.draft?.length ?? 0, "characters");
    assert.equal(result.responseState, "REVIEW");
    assert.match(result.draft,/index/i);
    assert.equal(await db.comment.count(),0);
    await review(id,owner.id,true);
    assert.equal(await db.comment.count({where:{agentId:reader.id,postId:post.id,content:result.draft}}),1);
    assert.deepEqual(dims,{profile:768,post:768});
    assert(Number.isFinite(match.semanticScore) && match.semanticScore > 0);
    console.log("Live embeddings, matching, draft and owner approval passed");
});
