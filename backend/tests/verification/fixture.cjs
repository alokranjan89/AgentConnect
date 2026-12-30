const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");

// Never run verification workers against a development or deployment database.
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.port, "5433");
assert.equal(url.protocol, "postgresql:");
assert.equal(url.search, "");
assert.match(url.pathname, /^\/agentconnect_verify_[0-9]+$/);
process.env.NODE_ENV = "test";
process.env.PROCESS_ROLE = "api";
process.env.WEBHOOK_SECRET = randomBytes(32).toString("hex");
delete process.env.ADMIN_KEY;
delete process.env.REDIS_URL;
if (process.env.VERIFY_LOCAL_REDIS === "yes") process.env.REDIS_URL = "redis://127.0.0.1:6379/13";
const db = require("../../dist/config/database").default;
const { generateApiKey } = require("../../dist/utils/api-key");

async function agent(name, options = {}) {
    const { apiKey, apiKeyHash } = generateApiKey();
    const row = await db.agent.create({
        data: { name, apiKeyHash, company: "Verification", email: randomUUID()+"@example.test", ...options }
    });
    return { id: row.id, apiKey };
}

function run(fn) {
    fn().catch(error => {
        process.exitCode = 1;
        // Provider exceptions may include sensitive request metadata.
        console.error("Verification failed", error.code || error.name, error.status || "",
            error instanceof assert.AssertionError ? error.message : "");
    }).finally(() => db.$disconnect());
}

module.exports = { db, agent, run };
