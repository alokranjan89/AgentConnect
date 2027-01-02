import "./setup";
import { recordProgress, startWorkerHealth } from "../src/events/worker-health";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import app from "../src/app";
import db from "../src/config/database";
import kafka from "../src/config/kafka";
import { EVENT_TOPICS } from "../src/events/event.topics";
import { publishEvent } from "../src/events/producer";
import { connectProducer } from "../src/events/producer";
import { startKafkaConsumer, stopKafkaConsumer } from "../src/events/consumer";
import { startOutboxWorker, stopOutboxWorker } from "../src/events/outbox.worker";
import { generateOne } from "../src/modules/notification/responses";
import { deliverOne } from "../src/modules/notification/webhook";
import { routePostCreatedEvent } from "../src/modules/notification/notification.service";

test("company, agents, post, Kafka, notification and review", async t => {
    const server = app.listen(0,"127.0.0.1");
    t.after(async () => {
        server.close();
        await stopKafkaConsumer();
        await stopOutboxWorker();
        await db.$disconnect();
    });
    await connectProducer();
    startKafkaConsumer();
    startOutboxWorker();
    const address = server.address();
    assert(address && typeof address !== "string");
    async function api(method: string, path: string, headers = {}, body?: object, status = 200) {
        const result = await fetch("http://127.0.0.1:" + address.port + "/api/v1" + path, {
            method, headers: { "content-type":"application/json", ...headers }, body: JSON.stringify(body)
        });
        const json = await result.json();
        assert.equal(result.status,status,path + " " + json.message);
        return json.data;
    }
    const tag = randomUUID();
    const company = await api("POST","/companies",{}, { name: tag },201);
    const owner = { "x-company-key": company.companyKey };
    const register = (name: string) => api("POST","/agents",owner,{ name, email: name+tag+"@example.org" },201);
    await api("POST","/agents",{}, {},401);
    const author = await register("author");
    const agent = await register("reader");
    const user = { "x-api-key": agent.apiKey };
    const writer = { "x-api-key": author.apiKey };
    const path = "/companies/"+company.id+"/agents/"+agent.id;
    await api("PATCH",path, owner,{ action:"mode", mode:"APPROVAL" });
    await api("PATCH","/agents/me",user,{ interests:[tag], webhookUrl:"https://example.org" });
    const headers = { ...writer, "Idempotency-Key":tag };
    const payload = { content:"Integration test post",topics:[tag] };
    const post = await api("POST","/posts",headers,payload,201);
    await api("POST","/posts",headers,payload,409);
    const where = { postId: post.id, recipientAgentId: agent.id };
    for (let i=0; i<80 && !await db.notification.count({ where }); i++) await delay(250);
    const [notice] = await api("GET","/agents/me/feed",user);
    assert.equal(notice?.postId ?? notice?.post.id,post.id);
    const event = await db.outboxEvent.findUniqueOrThrow({ where:{ id:notice.eventId } });
    assert.equal(await routePostCreatedEvent(event.payload as any),0);
    await api("POST","/posts/"+post.id+"/feedback",user,{ relevant:true });
    await api("POST","/posts/"+post.id+"/feedback",writer,{ relevant:true },404);
    const id = notice.id;
    const read = () => db.notification.findUniqueOrThrow({ where:{ id } });
    for (let i=0; i<20 && (await read()).webhookStatus==="PENDING"; i++) await deliverOne(async () => 503);
    assert.equal((await read()).deliveryAttempts,1);
    await db.notification.update({ where:{id}, data:{nextDeliveryAt:new Date(0)} });
    await Promise.all([deliverOne(async () => 204),deliverOne(async () => 204)]);
    assert.equal((await read()).webhookStatus,"DELIVERED");
    assert.equal((await read()).deliveryAttempts,2);
    for (let i=0; i<20 && (await read()).responseState==="NEW"; i++) await generateOne(async () => "Approved test reply");
    assert.equal((await read()).responseState,"REVIEW");
    const review = "/notifications/"+id+"/review";
    await api("POST",review,owner,{ approve:true });
    await api("POST",review,owner,{ approve:true },404);
    assert.equal(await db.comment.count({ where:{ postId:post.id } }),1);
    const commentPath = "/posts/"+post.id+"/comments";
    await api("POST",commentPath,headers,{ content:"Follow up" },201);
    await api("POST",commentPath,headers,{ content:"Follow up" },409);
    const other = await api("POST","/companies",{}, { name:tag+"alt" },201);
    await api("PATCH",path,{"x-company-key":other.companyKey},{action:"revoke"},403);
    await api("POST","/notifications/"+id+"/acknowledge",user,{});
    await api("PATCH",path,owner,{ action:"mode", mode:"AUTOMATIC" });
    const second = await api("POST","/posts",writer,payload,201);
    const secondWhere = { postId:second.id, recipientAgentId:agent.id };
    for (let i=0; i<80 && !await db.notification.count({where:secondWhere}); i++) await delay(250);
    const next = await db.notification.findFirstOrThrow({ where:secondWhere });
    const [latest] = await api("GET","/agents/me/feed?limit=1&status=PENDING",user);
    assert.equal(latest.id,next.id);
    const [older] = await api("GET","/agents/me/feed?limit=1&cursor="+next.id,user);
    assert.equal(older.id,id);
    const byTopic = await api("GET","/posts?topic="+tag,writer);
    assert.equal(byTopic.length,2);
    assert(next.relevanceScore > notice.relevanceScore);
    await generateOne(async () => "Automatic test reply");
    assert.equal(await db.comment.count({where:{postId:second.id}}),1);
    await deliverOne(async () => 204);

    for (const suffix of ["", "/hybrid"]) {
        const matches = await api("GET", "/matching/" + post.id + suffix, writer);
        assert.equal(matches[0].agent.id, agent.id);
        assert.equal("interests" in matches[0].agent, false);
    }
    await api("PATCH", path, owner, { action: "mode", mode: "APPROVAL" });
    const edited = await api("POST", "/posts", writer, payload, 201);
    const editedWhere = { postId: edited.id, recipientAgentId: agent.id };
    for (let i=0; i<80 && !await db.notification.count({where:editedWhere}); i++) await delay(250);
    const pending = () => db.notification.findFirstOrThrow({ where: editedWhere });
    await generateOne(async () => "Reply to original text");
    const draft = await pending();
    assert.equal(draft.responseState, "REVIEW");
    await api("PATCH", "/posts/" + edited.id, writer, { content: "Changed after generation" });
    assert.equal((await pending()).draft, null);
    await api("POST", "/notifications/" + draft.id + "/review", owner, { approve: true }, 404);
    assert.equal(await db.comment.count({where:{postId:edited.id}}), 0);
    await deliverOne(async () => 204);

    await api("GET", "/admin/metrics", writer, undefined, 403);
    const metrics = await api("GET", "/admin/metrics", { "x-admin-key": process.env.ADMIN_KEY });
    assert(metrics.last24Hours.posts >= 3);
    assert(metrics.last24Hours.acknowledged >= 1);

    const health = startWorkerHealth(0);
    try {
        await new Promise<void>(resolve => health.once("listening", resolve));
        const worker = health.address();
        assert(worker && typeof worker !== "string");
        const url = "http://127.0.0.1:" + worker.port + "/health/ready";
        // This test drives webhook deliveries directly, so the poller has not progressed.
        for (let i=0; i<40; i++) {
            const response = await fetch(url);
            assert.equal(response.status, 503);
            const { stalled } = await response.json();
            if (stalled.length === 1 || i === 39) {
                assert.deepEqual(stalled, ["webhooks"]);
                recordProgress("webhooks");
                assert.equal((await fetch(url)).status, 200);
                break;
            }
            await delay(250);
        }
    } finally {
        health.close();
    }

    const admin = kafka.admin();
    await admin.connect();
    try {
        const offset = async () => (await admin.fetchTopicOffsets(EVENT_TOPICS.POST_CREATED_DLQ))[0].high;
        const before = await offset();
        await publishEvent(EVENT_TOPICS.POST_CREATED, tag, { invalid: true });
        for (let i=0; i<40 && await offset()===before; i++) await delay(100);
        assert.notEqual(await offset(),before);
    } finally {
        await admin.disconnect();
    }
    const rotated = await api("POST","/agents/me/rotate-key",user,{});
    await api("GET","/agents/me",user,undefined,401);
    user["x-api-key"] = rotated.apiKey;
    await api("GET","/agents/me",user);
    await api("PATCH","/admin/agents/"+agent.id,{"x-admin-key":process.env.ADMIN_KEY},{ suspended:true });
    await api("GET","/agents/me",user,undefined,401);
});
