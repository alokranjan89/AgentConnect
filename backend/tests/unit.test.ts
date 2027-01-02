import "./setup";
import { recordProgress, stalledComponents } from "../src/events/worker-health";
import test from "node:test";
import assert from "node:assert/strict";
import { publicAddress, signature, webhookKey } from "../src/modules/notification/webhook";
import { checkReply } from "../src/modules/notification/responses";
import { updateAgentProfileSchema } from "../src/modules/agent/agent.validation";

import { calculateHybridScore } from "../src/utils/hybrid-score";
import { normalizeTopic } from "../src/utils/normalize-topic";
import { generateApiKey } from "../src/utils/api-key";
test("topics, score bounds and key generation", () => {
    assert.equal(normalizeTopic("  Data   Science "), "data science");
    assert.equal(calculateHybridScore(1,0),0.4);
    assert.equal(calculateHybridScore(3,2),1);
    assert.throws(() => calculateHybridScore(NaN,1));
    assert.notEqual(generateApiKey().apiKeyHash, generateApiKey().apiKeyHash);
});
test("only public IPv4 addresses", () => {
    for (const ip of ["127.0.0.1","10.0.0.1","169.254.169.254","168.63.129.16","::1","192.168.1.1","0.0.0.0"])
        assert.equal(publicAddress(ip),false);
    assert.equal(publicAddress("1.1.1.1"),true);
});
test("webhook signatures bind payload and recipient", () => {
    const key = webhookKey("first","secret");
    assert.notEqual(signature("body",key), signature("body",webhookKey("second","secret")));
    assert.notEqual(signature("body",key), signature("changed",key));
});
test("reject unsafe endpoint formats", () => {
    for (const webhookUrl of ["http://site.test","https://user@site.test","https://site.test:9999"])
        assert.equal(updateAgentProfileSchema.safeParse({ webhookUrl }).success,false);
});
test("worker readiness requires recent progress from every enabled loop", () => {
    assert.deepEqual(stalledComponents(), ["consumer", "outbox", "webhooks"]);
    recordProgress("consumer");
    recordProgress("outbox");
    assert.deepEqual(stalledComponents(), ["webhooks"]);
    recordProgress("webhooks");
    assert.deepEqual(stalledComponents(), []);
    assert.equal(stalledComponents(Date.now() + 61000).length, 3);
});
test("response policy", () => {
    for (const text of ["SKIP","visit https://example.org","x".repeat(2001),"@everyone"]) assert.equal(checkReply(text),null);
    assert.equal(checkReply(" Good point "), "Good point");
});
