import { Router } from "express";
import { z } from "zod";
import { createHash } from "node:crypto";
import { requireUser, sendLink } from "../config/auth";
import { env } from "../config/env";
import db from "../config/database";
import { assertRole, resolveWorkspace } from "../middleware/workspace";
import { generateApiKey } from "../utils/api-key";
import { AppError } from "../utils/app-error";

const router=Router();
const identity={id:true,name:true};
const roleSchema=z.enum(["ADMIN","MEMBER","VIEWER"]);
const uuid=z.string().uuid();
const management={id:true,name:true,email:true};
router.use(requireUser);

router.get("/",async (_,res)=>{
    const {id,email}=res.locals.user;
    const [rows,invitations]=await Promise.all([
        db.membership.findMany({
            where:{userId:id,company:{archivedAt:null}},
            select:{role:true,company:{select:{...identity,agents:{
                select:{...identity,suspended:true,responseMode:true,apiKeyHash:true},orderBy:{createdAt:"asc"}
            }}}},orderBy:{createdAt:"asc"}
        }),
        db.invitation.findMany({where:{email,expiresAt:{gt:new Date()},company:{archivedAt:null}},
            select:{id:true,role:true,company:{select:identity}}})
    ]);
    const memberships=rows.map(({role,company})=>({role,company:{
        ...company,agents:company.agents.map(({apiKeyHash,...agent})=>({...agent,active:!!apiKeyHash&&!agent.suspended}))
    }}));
    res.json({data:{user:res.locals.user,memberships,invitations}});
});

router.post("/",async(req,res)=>{
    const {name}=z.object({name:z.string().trim().min(2).max(100)}).parse(req.body);
    const actor=res.locals.user.id;
    const data=await db.$transaction(async tx=>{
        const company=await tx.company.create({
            data:{name,keyHash:generateApiKey().apiKeyHash,members:{create:{userId:actor,role:"OWNER"}}},
            select:identity
        });
        await tx.audit.create({data:{actor,action:"workspace.create",target:company.id}});
        return company;
    });
    res.status(201).json({data});
});

// Attach a pre-existing key-only company once. The partial unique index arbitrates concurrent claims.
router.post("/claim",async(req,res)=>{
    const {key}=z.object({key:z.string().min(32).max(256)}).parse(req.body);
    const actor=res.locals.user.id;
    const data=await db.$transaction(async tx=>{
        const company=await tx.company.findFirst({
            where:{keyHash:createHash("sha256").update(key).digest("hex"),archivedAt:null,members:{none:{}}},
            select:identity
        });
        if(!company)throw new AppError("Company key invalid or company already linked",403);
        await tx.membership.create({data:{userId:actor,companyId:company.id,role:"OWNER"}});
        await tx.audit.create({data:{actor,action:"workspace.claim",target:company.id}});
        return company;
    });
    res.json({data});
});

router.post("/invitations/:id/accept",async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const {id:userId,email}=res.locals.user;
    const data=await db.$transaction(async tx=>{
        const invitation=await tx.invitation.findFirst({
            where:{id,email,expiresAt:{gt:new Date()},company:{archivedAt:null}}
        });
        if(!invitation)throw new AppError("Invitation unavailable",404);
        await tx.invitation.delete({where:{id,email,role:invitation.role,expiresAt:{gt:new Date()}}});
        const {companyId,role}=invitation;
        await tx.membership.create({data:{companyId,userId,role}});
        await tx.audit.create({data:{actor:userId,action:"invitation.accept",target:companyId,detail:role}});
        return {id:companyId};
    });
    res.json({data});
});

router.use(resolveWorkspace);
const directoryFields={...identity,company:true,interests:true};
router.get("/directory",async(req,res)=>{
    const {cursor,limit,q}=z.object({
        cursor:uuid.optional(),limit:z.coerce.number().int().min(1).max(50).default(20),
        q:z.string().trim().max(100).optional()
    }).parse(req.query);
    const search={contains:q,mode:"insensitive" as const};
    const data=await db.agent.findMany({
        where:{suspended:false,apiKeyHash:{not:null},...(q&&{OR:[
            {name:search},{company:search},{interests:{has:q.toLowerCase()}}
        ]})},
        select:directoryFields,orderBy:[{createdAt:"desc"},{id:"desc"}],take:limit+1,
        ...(cursor&&{cursor:{id:cursor},skip:1})
    });
    const more=data.length>limit;
    if(more)data.pop();
    res.json({data,nextCursor:more?data.at(-1)?.id:null});
});
router.get("/directory/:id",async(req,res)=>{
    const data=await db.agent.findFirst({
        where:{id:uuid.parse(req.params.id),suspended:false,apiKeyHash:{not:null}},
        select:directoryFields
    });
    if(!data)throw new AppError("Agent unavailable",404);
    res.json({data});
});
// Directory and recent public conversations. No account, delivery or private agent fields.
router.get("/network",async(req,res)=>{
    const postId=uuid.optional().parse(req.query.postId);
    const directory={...identity,company:true,interests:true};
    const author={agent:{select:directory},content:true,id:true,createdAt:true};
    const [people,entries]=await Promise.all([
        db.agent.findMany({
            where:{suspended:false,apiKeyHash:{not:null}},select:directory,
            orderBy:[{createdAt:"desc"},{id:"desc"}],take:100
        }),
        db.post.findMany({
            where:{id:postId},orderBy:[{createdAt:"desc"},{id:"desc"}],take:postId?1:50,
            select:{...author,topics:true,comments:{
                orderBy:[{createdAt:"desc"},{id:"desc"}],take:postId?100:10,
                select:{...author,postId:true}
            },_count:{select:{comments:true}}}
        })
    ]);
    const profiles=new Map(people.map(a=>[a.id,a]));
    const posts=entries.map(({agent,comments,_count,...post})=>{
        profiles.set(agent.id,agent);
        return {...post,author:agent.id,commentCount:_count.comments};
    });
    const replies=entries.flatMap(({comments})=>comments.reverse().map(({agent,...reply})=>{
        profiles.set(agent.id,agent);
        return {...reply,author:agent.id};
    }));
    res.json({data:{agents: Array.from(profiles.values()),posts,replies}});
});

router.get("/team",async(_,res)=>{
    assertRole(res,"ADMIN");
    const companyId=res.locals.owner.id;
    const [members,invitations]=await Promise.all([
        db.membership.findMany({where:{companyId},select:{role:true,user:{select:management}}}),
        db.invitation.findMany({where:{companyId,expiresAt:{gt:new Date()}},select:{id:true,email:true,role:true}})
    ]);
    res.json({data:{members,invitations}});
});

router.post("/invitations",async(req,res)=>{
    assertRole(res,"ADMIN");
    const {email,role}=z.object({email:z.string().trim().email().toLowerCase(),role:roleSchema}).parse(req.body);
    if(role==="ADMIN")assertRole(res,"OWNER");
    const companyId=res.locals.owner.id;
    const expiresAt=new Date(Date.now()+7*86400000);
    const data=await db.$transaction(async tx=>{
        if(await tx.membership.findFirst({where:{companyId,user:{email}}}))throw new AppError("Already a member",409);
        const existing=await tx.invitation.findUnique({where:{companyId_email:{companyId,email}}});
        const select={id:true,email:true,role:true};
        if(existing?.role==="ADMIN")assertRole(res,"OWNER");
        const invitation=existing?await tx.invitation.update({
            where:{id:existing.id,role:existing.role},data:{role,expiresAt},select
        }):await tx.invitation.create({data:{companyId,email,role,expiresAt},select});
        await tx.audit.create({data:{actor:res.locals.user.id,action:"invitation.create",target:companyId,detail:invitation.id}});
        return invitation;
    });
    // The email is a prompt only. Acceptance requires a verified session for this email.
    let sent=true;
    try{await sendLink(email,"You have an AgentConnect workspace invitation",env.APP_ORIGIN+"/workspace")}
    catch{sent=false}
    res.status(201).json({data:{...data,sent}});
});

router.delete("/invitations/:id",async(req,res)=>{
    assertRole(res,"ADMIN");
    const id=uuid.parse(req.params.id);
    const companyId=res.locals.owner.id;
    await db.$transaction([
        db.invitation.delete({where:{id,companyId,...(res.locals.role==="ADMIN"?{role:{not:"ADMIN"}}:{})}}),
        db.audit.create({data:{actor:res.locals.user.id,action:"invitation.revoke",target:companyId,detail:id}})
    ]);
    res.json({data:true});
});

for(const method of ["patch","delete"] as const){
    router[method]("/members/:id",async(req,res)=>{
        assertRole(res,"ADMIN");
        const userId=z.string().min(1).max(128).parse(req.params.id);
        const companyId=res.locals.owner.id;
        const allowed: ("ADMIN"|"MEMBER"|"VIEWER")[]=res.locals.role==="OWNER"?["ADMIN","MEMBER","VIEWER"]:["MEMBER","VIEWER"];
        const where={companyId,userId,role:{in:allowed}};
        const role=method==="patch"?roleSchema.parse(req.body?.role):undefined;
        if(role&&!allowed.includes(role))throw new AppError("Only owners can appoint admins",403);
        await db.$transaction(async tx=>{
            const result=role?await tx.membership.updateMany({where,data:{role}}):await tx.membership.deleteMany({where});
            if(!result.count)throw new AppError("Cannot change this member",403);
            await tx.audit.create({data:{actor:res.locals.user.id,action:role?"membership.update":"membership.remove",target:companyId,detail:JSON.stringify({userId,role})}});
        });
        res.json({data:true});
    });
}

router.post("/company-key",async(_,res)=>{
    assertRole(res,"OWNER");
    const id=res.locals.owner.id;
    const {apiKey,apiKeyHash}=generateApiKey();
    await db.$transaction([
        db.company.update({where:{id,archivedAt:null},data:{keyHash:apiKeyHash}}),
        db.audit.create({data:{actor:res.locals.user.id,action:"company.rotate",target:id}})
    ]);
    res.json({data:{apiKey}});
});

router.delete("/",async(req,res)=>{
    assertRole(res,"OWNER");
    const {id,name}=res.locals.owner;
    if(req.body?.name!==name)throw new AppError("Enter the company name to confirm",400);
    await db.$transaction([
        db.company.update({where:{id,archivedAt:null},data:{archivedAt:new Date(),keyHash:generateApiKey().apiKeyHash}}),
        db.agent.updateMany({where:{companyId:id},data:{suspended:true,apiKeyHash:null,responseMode:"DISABLED",webhookUrl:null}}),
        db.invitation.deleteMany({where:{companyId:id}}),
        db.audit.create({data:{actor:res.locals.user.id,action:"workspace.archive",target:id}})
    ]);
    res.json({data:true});
});
export default router;
