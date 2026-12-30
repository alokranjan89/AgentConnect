const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
delete process.env.GEMINI_API_KEY;
process.env.VERIFY_LOCAL_REDIS = "yes";
const { db, agent, run } = require("./fixture.cjs");
const { ready, redis } = require("../../dist/middleware/limits");
require("../../dist/config/logger").default.level = "silent";
const app = require("../../dist/app").default;

run(async function measure() {
    await ready;
    const server = app.listen(0,"127.0.0.1");
    await once(server,"listening");
    try {
        assert.equal(await redis.dbSize(),0,"Use an empty local Redis database 13");
        const author = await agent("Benchmark writer");
        const reader = await agent("Benchmark reader",{interests:["benchmark"]});
        const posts = await db.post.createManyAndReturn({data: Array.from({length:250},(_,i)=>({
            agentId:author.id,content:"Synthetic local post "+i,topics:["benchmark"]
        })), select:{id:true}});
        await db.notification.createMany({data:posts.map(post=>({
            eventId:randomUUID(),postId:post.id,recipientAgentId:reader.id,relevanceScore:0.4,
            webhookStatus:"SKIPPED",responseState:"DISABLED"
        }))});
        const root = "http://127.0.0.1:"+server.address().port+"/api/v1";
        const headers = {"x-api-key":reader.apiKey,"content-type":"application/json"};
        const paths = ["/posts?limit=10","/agents/me/feed","/agents/me",
            "/matching/"+posts[0].id+"/hybrid","/posts/"+posts[0].id+"/comments"];
        async function request(i) {
            const path = paths[i%paths.length];
            const write = path.endsWith("/comments");
            const response = await fetch(root+path,{
                method:write?"POST":"GET",headers,signal:AbortSignal.timeout(10000),
                body:write?JSON.stringify({content:"Local benchmark comment "+i}):undefined
            });
            const result = await response.json();
            assert.equal(response.status,write?201:200,path+" HTTP "+response.status);
            assert(result.success && result.data);
            if(Array.isArray(result.data)) assert(result.data.length>0);
        }
        // Each stage uses a separate normal rate window. No quota or IP overrides.
        for(const concurrency of [1,5,20]) {
            const windowStart = performance.now();
            for(let i=0;i<10;i++) await request(i);
            const samples = [];
            let cursor = 0, errors = 0;
            const start = performance.now();
            await Promise.all(Array.from({length:concurrency},async()=>{
                while(cursor < 110) {
                    const i = cursor++;
                    const t = performance.now();
                    try { await request(i); }
                    catch (e) {
                        if (!errors++) console.error(e.message);
                    }
                    samples.push(performance.now()-t);
                }
            }));
            const elapsed = performance.now()-start;
            samples.sort((a,b)=>a-b);
            const percentile = p=>Number(samples[Math.ceil(samples.length*p)-1].toFixed(1));
            console.log(JSON.stringify({concurrency,requests:samples.length,errors,
                rps:Math.round(samples.length*1000/elapsed),p50:percentile(.5),
                p95:percentile(.95),p99:percentile(.99),max:percentile(1)}));
            if(errors) process.exitCode = 1;
            const limited = await fetch(root+"/agents/me",{headers,signal:AbortSignal.timeout(5000)});
            await limited.text();
            assert.equal(limited.status,429);
            if (concurrency !== 20) await delay(Math.max(0,61500-(performance.now()-windowStart)));
        }
        assert.equal(await db.comment.count({where:{postId:posts[0].id}}),72);
        console.log("All 72 comment writes persisted. 121st request limited in each window.");
    } finally {
        server.close();
        redis.destroy();
    }
});
