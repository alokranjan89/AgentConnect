const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { parseEnv } = require("node:util");
const { readFileSync } = require("node:fs");

function check(role, extra = {}) {
    const sample = parseEnv(readFileSync(`.env.${role}.example`, "utf8"));
    const result = spawnSync(process.execPath, ["-e", "require('./dist/config/env')"], {
        env: { ...sample, NODE_ENV: "production", PROCESS_ROLE: role, ...extra },
        encoding: "utf8", timeout: 10000
    });
    if (result.error) throw result.error;
    return result;
}

test("worker accepts broker settings without browser or mail secrets", () => {
    assert.equal(check("worker").status, 0);
    assert.match(check("worker", { ADMIN_KEY: "a".repeat(40) }).stderr, /API credentials/);
    assert.match(check("worker", { KAFKA_TLS: "false" }).stderr, /KAFKA_TLS=true/);
});

test("API requires a session secret and rejects broker credentials", () => {
    const api = { BETTER_AUTH_SECRET: "b".repeat(40) };
    assert.equal(check("api", api).status, 0);
    assert.match(check("api").stderr, /BETTER_AUTH_SECRET/);
    assert.match(check("api", { ...api, KAFKA_PASSWORD: "dummy" }).stderr, /broker credentials/);
});
