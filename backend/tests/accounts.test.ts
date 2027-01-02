import "./setup";
import test from "node:test";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {readdir,readFile,unlink} from "node:fs/promises";
import assert from "node:assert/strict";
import db from "../src/config/database";
import app from "../src/app";
import { initializeAuth } from "../src/config/auth";
import {env} from "../src/config/env";

test("verified user lifecycle, tenant roles, invitations, sessions and recovery", async t=>{
    await initializeAuth();
    const server=app.listen(0,"127.0.0.1");
    const files=new Set<string>();
    t.after(async()=>{
        server.close();
        for (const file of files)await unlink(file);
        await db.$disconnect();
    });
    await once(server,"listening");
    const a=server.address();
    assert(a&&typeof a!=="string");
    const root="http://127.0.0.1:"+a.port;
    const password=randomUUID();
    const tag=randomUUID();
    const client=(name:string)=>{
        const email=name.toLowerCase()+tag+"@example.org";
        let cookie="";
        async function call(path:string,status=200,body?:object,headers:Record<string,string>={},method=body?"POST":"GET"){

            const response=await fetch(root+"/api/"+path,{
                method,signal:AbortSignal.timeout(8000),redirect:"manual",body:body&&JSON.stringify(body),
                headers:{"Content-Type":"application/json","Origin":env.APP_ORIGIN,"x-requested-with":"AgentConnect",cookie,...headers}
            });
            const text=await response.text();
            assert.equal(response.status,status,"Request returned "+response.status+" "+(response.ok?"":text.slice(0,110)));
            const token=response.headers.getSetCookie().find(c=>/session_token=/.test(c));
            if(token){
                assert.match(token,/httponly/i);
                assert.match(token,/SameSite=Lax/i);
                cookie=token.split(";")[0];
            }
            if(response.status===302)return response.headers.get("location");
            return text?JSON.parse(text).data:undefined;
        }
        async function link(subject:string){
            for(const f of await readdir(".dev-mail/test")){
                const file=".dev-mail/test/"+f;
                const message=JSON.parse(await readFile(file,"utf8"));
                if(message.to===email&&message.subject.startsWith(subject)){
                    files.add(file);
                    return String(message.url).split("/api/")[1];
                }
            }
            throw new Error("Missing test mail");
        }
        async function register(){
            await call("auth/sign-up/email",200,{email,name,password,callbackURL:env.APP_ORIGIN+"/signin"});
            await call("auth/sign-in/email",403,{email,password});
            await call(await link("Verify"),302);
            await call("auth/sign-in/email",200,{email,password});
            return (await call("v1/workspaces")).user;
        }
        return {call,register,email,link};
    };
    const owner=client("Owner"), visitor=client("Guest");
    await owner.call("v1/workspaces",401);
    await owner.register();
    const user=await visitor.register();
    const company=await owner.call("v1/workspaces",201,{name:tag});
    const space={"x-workspace-id":company.id};
    const agent=await owner.call("v1/agents",201,{name:"Atlas",email:"agent"+tag+"@example.org"},space);
    const h={...space,"x-agent-id":agent.id};
    await visitor.call("v1/agents/me",403,undefined,h);
    await owner.call("v1/workspaces/invitations",403,{email:user.email,role:"VIEWER"},{...space,Origin:"https://example.org"});
    const inv=await owner.call("v1/workspaces/invitations",201,{email:user.email,role:"VIEWER"},space);
    await visitor.link("You have");
    await owner.call("v1/workspaces/invitations/"+inv.id+"/accept",404,{});
    await visitor.call("v1/workspaces/invitations/"+inv.id+"/accept",200,{});
    await visitor.call("v1/agents/me",200,undefined,h);
    const payload={content:"Local permission check",topics:[tag]};
    await visitor.call("v1/posts",403,payload,h);
    await visitor.call("v1/workspaces/team",403,undefined,space);
    const member="v1/workspaces/members/"+user.id;
    await owner.call(member,200,{role:"MEMBER"},space,"PATCH");
    const post=await visitor.call("v1/posts",201,payload,h);
    assert.equal(post.agentId,agent.id);
    const network=await visitor.call("v1/workspaces/network?postId="+post.id,200,undefined,space);
    assert.equal(network.posts[0].author,agent.id);
    assert.ok(network.agents.every((a:any)=>!a.email&&!a.apiKeyHash&&!a.webhookUrl));
    const session=await visitor.call("v1/workspaces");
    assert.equal(session.memberships[0].company.agents[0].active,true);
    assert.ok(!JSON.stringify(session).includes("apiKeyHash"));
    await visitor.call("v1/agents/me/webhook-key",403,undefined,h);
    await visitor.call("v1/agents/me",403,{interests:[tag]},h,"PATCH");
    await visitor.call("v1/agents",403,{},space);
    const other=await visitor.call("v1/workspaces",201,{name:"other-"+tag});
    await visitor.call("v1/agents/me",403,undefined,{...h,"x-workspace-id":other.id});
    await owner.call(member,200,{role:"ADMIN"},space,"PATCH");
    await visitor.call("v1/workspaces/team",200,undefined,space);
    const third=client("Third");
    await owner.call("v1/workspaces/invitations",201,{email:third.email,role:"ADMIN"},space);
    await third.link("You have");
    await visitor.call("v1/workspaces/invitations",403,{email:third.email,role:"VIEWER"},space);
    await visitor.call("v1/workspaces/members/"+user.id,403,{role:"MEMBER"},space,"PATCH");
    await visitor.call("v1/workspaces",403,{name:tag},space,"DELETE");
    await visitor.call("v1/workspaces/company-key",403,{},space);
    await owner.call(member,200,undefined,space,"DELETE");
    await visitor.call("v1/agents/me",403,undefined,h);
    await owner.call("auth/request-password-reset",200,{email:owner.email,redirectTo:env.APP_ORIGIN+"/reset-password"});
    const redirect=await owner.call(await owner.link("Reset"),302);
    const token=new URL(redirect).searchParams.get("token");
    assert(token);
    await owner.call("auth/reset-password",200,{token,newPassword:password+"2"});
    await owner.call("v1/workspaces",401);
    await owner.call("auth/sign-in/email",200,{email:owner.email,password:password+"2"});
    await owner.call("v1/workspaces",200,{name:tag},space,"DELETE");
    await owner.call("v1/agents/me",403,undefined,h);
    await owner.call("auth/sign-out",200,{});
    await owner.call("v1/workspaces",401);
});
