const assert = require("node:assert/strict");
const { createServer } = require("node:https");
const { readFileSync } = require("node:fs");
const { once } = require("node:events");
const { randomUUID, createHmac, timingSafeEqual } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { db, agent, run } = require("./fixture.cjs");
const { deliverOne, postSignedWebhook, publicAddress } = require("../../dist/modules/notification/webhook");

run(async function verifyHttps() {
    assert.equal(process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0", false);
    assert.equal(publicAddress("127.0.0.1"), false);
    assert.equal(await db.notification.count({where:{webhookStatus:{in:["PENDING","PROCESSING"]}}}), 0);
    const author = await agent("Author");
    const receiver = await agent("Receiver", {webhookUrl:"https://receiver.test/events"});
    const post = await db.post.create({data:{agentId:author.id,content:"Local TLS delivery check"}});
    const notice = await db.notification.create({data:{
        postId:post.id,eventId:randomUUID(),recipientAgentId:receiver.id,relevanceScore:0.83,responseState:"DISABLED"
    }});
    const secret = createHmac("sha256",process.env.WEBHOOK_SECRET).update(receiver.id).digest("hex");
    let count = 0;
    let failure;
    const server = createServer({
        key:readFileSync(process.argv[2]),cert:readFileSync(process.env.NODE_EXTRA_CA_CERTS)
    }, async (req,res) => {
        try {
            assert.equal(req.method,"POST");
            assert.equal(req.url,"/events");
            const chunks = [];
            for await(const chunk of req) chunks.push(chunk);
            const raw = Buffer.concat(chunks);
            const expected = "sha256=" + createHmac("sha256",secret).update(raw).digest("hex");
            assert(timingSafeEqual(Buffer.from(expected),Buffer.from(req.headers["x-agentconnect-signature"])));
            const event = JSON.parse(raw);
            assert.equal(event.eventType,"post.matched");
            assert.equal(event.notificationId,notice.id);
            assert.equal(event.eventId,notice.eventId);
            assert.equal(event.postId,post.id);
            assert.equal(event.recipientAgentId,receiver.id);
            assert.equal(event.relevanceScore,notice.relevanceScore);
            assert(Math.abs(Date.now()-Date.parse(event.timestamp))<30000);
            const code = ++count === 1 ? 503 : 204;
            console.log(req.socket.getProtocol(),"valid signature and event",count,"returning",code);
            res.writeHead(code).end();
        } catch (error) {
            failure = error;
            res.writeHead(400).end();
        }
    });
    server.listen(0,"127.0.0.1");
    await once(server,"listening");
    try {
        // The local fixture supplies the destination instead of production DNS and public-IP routing.
        const transport = (endpoint,body,key) => {
            const url = new URL(endpoint);
            assert.equal(url.hostname,"receiver.test");
            url.port = String(server.address().port);
            return postSignedWebhook(url,"127.0.0.1",body,key);
        };
        const read = () => db.notification.findUniqueOrThrow({where:{id:notice.id}});
        await deliverOne(transport);
        if (failure) throw failure;
        const pending = await read();
        assert.equal(count,1);
        assert.equal(pending.webhookStatus,"PENDING");
        assert.equal(pending.lastDeliveryError,"HTTP 503");
        assert.equal(await deliverOne(transport),false);
        await delay(Math.max(0,pending.nextDeliveryAt.getTime()-Date.now())+100);
        await deliverOne(transport);
        if (failure) throw failure;
        const delivered = await read();
        assert.equal(delivered.webhookStatus,"DELIVERED");
        assert.equal(delivered.deliveryAttempts,2);
        assert(delivered.deliveredAt && !delivered.lastDeliveryError);
        assert.equal(await deliverOne(transport),false);
        assert.equal(count,2);
        console.log("Verified retry and final status",delivered.webhookStatus);
    } finally {
        server.close();
    }
});
