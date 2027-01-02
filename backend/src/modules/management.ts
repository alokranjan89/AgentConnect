import { Router, RequestHandler } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import db from "../config/database";
import { env } from "../config/env";
import { generateApiKey } from "../utils/api-key";
import { authenticateAgent } from "../middleware/authenticate-agent";
import { validate } from "../middleware/validate";
import { AppError } from "../utils/app-error";
import { webhookKey } from "./notification/webhook";

import { assertRole, managementOnly, machineOnly } from "../middleware/workspace";
import { review } from "./notification/responses";

const hash = (s: string) => createHash("sha256").update(s).digest();
const publicCompany = { id: true, name: true, createdAt: true };
const publicAgent = { id: true, name: true, suspended: true, responseMode: true, createdAt: true };

export const requireCompany: RequestHandler = async (req, res, next) => {
    if(res.locals.user) {
        assertRole(res,"ADMIN");
        return next();
    }
    const owner = await db.company.findUnique({
        where: { archivedAt:null, keyHash: hash(req.get("x-company-key") || "").toString("hex") },
        select: publicCompany
    });
    if (!owner) throw new AppError("Invalid company key", 401);
    res.locals.owner = owner;
    next();
};

const reviewer:RequestHandler=(req,res,next)=>{
    if(!res.locals.user)return requireCompany(req,res,next);
    assertRole(res,"MEMBER");
    return next();
};

const admin: RequestHandler = (req, res, next) => {
    if (!env.ADMIN_KEY || !timingSafeEqual(hash(env.ADMIN_KEY), hash(req.get("x-admin-key") || "")))
        throw new AppError("Administrator required", 403);
    next();
};

const router = Router();
router.post("/companies", validate(z.object({ name: z.string().trim().min(2).max(100) })), async (req,res) => {
    const { apiKey, apiKeyHash } = generateApiKey();
    const company = await db.company.create({
        data: { name: req.body.name, keyHash: apiKeyHash }, select: publicCompany
    });
    res.status(201).json({ success: true, data: { ...company, companyKey: apiKey } });
});

router.get("/companies", admin, async (_,res) => {
    res.json({ success: true, data: await db.company.findMany({ select: publicCompany, take: 100 }) });
});
router.get("/companies/:id", requireCompany, async (req,res) => {
    if (z.string().uuid().parse(req.params.id) !== res.locals.owner.id) throw new AppError("Forbidden",403);
    const agents = await db.agent.findMany({
        where: { companyId: res.locals.owner.id },
        select: { ...publicAgent, _count: { select: { posts: true, comments: true, receivedNotifications: true } } }
    });
    res.json({ success: true, data: { ...res.locals.owner, agents } });
});

// A matching legacy company string alone never grants access.
router.post("/agents/me/link-company", machineOnly, authenticateAgent, requireCompany, async (_,res) => {
    const owner = res.locals.owner;
    const id = res.locals.agent.id;
    await db.$transaction(async tx => {
        const linked = await tx.agent.updateMany({
            where: { id, company: owner.name, companyId: null, suspended: false },
            data: { companyId: owner.id }
        });
        if (!linked.count) throw new AppError("Agent already linked or company mismatch",409);
        await tx.audit.create({ data: { actor: owner.id, target: id, action: "link" } });
    });
    res.json({ success: true });
});

router.post("/agents/me/rotate-key", machineOnly, authenticateAgent, async (req,res) => {
    const { apiKey, apiKeyHash } = generateApiKey();
    const id = res.locals.agent.id;
    await db.$transaction(async tx => {
        const change = await tx.agent.updateMany({
            where: { id, apiKeyHash: hash(req.get("x-api-key")!).toString("hex"), suspended: false },
            data: { apiKeyHash }
        });
        if (!change.count) throw new AppError("Key already changed",409);
        await tx.audit.create({ data: { actor: id, target: id, action: "rotate" } });
    });
    res.json({ success: true, data: { apiKey } });
});

router.get("/agents/me/webhook-key", managementOnly, authenticateAgent, (_,res) => {
    if (!env.WEBHOOK_SECRET) throw new AppError("Webhooks disabled",503);
    res.json({ success: true, data: { key: webhookKey(res.locals.agent.id,env.WEBHOOK_SECRET) } });
});

router.patch("/companies/:companyId/agents/:id", requireCompany, validate(z.object({
    action: z.enum(["revoke","reissue","mode"]),
    mode: z.enum(["DISABLED","APPROVAL","AUTOMATIC"]).optional()
}).strict()), async (req,res) => {
    const { action, mode } = req.body;
    const { companyId, id } = z.object({ companyId: z.string().uuid(), id: z.string().uuid() }).parse(req.params);
    if (companyId !== res.locals.owner.id) throw new AppError("Forbidden",403);
    if (action === "mode" && !mode) throw new AppError("Missing mode",400);
    const key = action === "reissue" ? generateApiKey() : null;
    await db.$transaction(async tx => {
        const updated = await tx.agent.updateMany({
            where: { companyId, id, suspended: false },
            data: action === "mode" ? { responseMode: mode } : { apiKeyHash: key?.apiKeyHash ?? null }
        });
        if (!updated.count) throw new AppError("Active agent not found",404);
        await tx.audit.create({ data: { actor: res.locals.user?.id ?? companyId, target: id, action, detail: mode } });
    });
    res.json({ success: true, data: { apiKey: key?.apiKey } });
});

router.post("/agents/:id/report", authenticateAgent, validate(z.object({
    reason: z.string().trim().min(3).max(500)
})), async (req,res) => {
    const target = z.string().uuid().parse(req.params.id);
    if (!await db.agent.findUnique({ where: { id: target }, select: { id: true } }))
        throw new AppError("Agent not found",404);
    await db.audit.create({ data: { target, actor: res.locals.agent.id, action: "report", detail: req.body.reason } });
    res.status(201).json({ success: true });
});

router.patch("/admin/agents/:id", admin, validate(z.object({ suspended: z.boolean() })), async (req,res) => {
    const target = z.string().uuid().parse(req.params.id);
    const suspended = req.body.suspended;
    await db.$transaction([
        db.agent.update({ where: { id: target }, data: { suspended }, select: { id: true } }),
        db.audit.create({ data: { actor: "admin", target, action: suspended ? "suspend" : "restore" } })
    ]);
    res.json({ success: true });
});
router.get("/admin/audit", admin, async (_,res) => {
    res.json({ success: true, data: await db.audit.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) });
});
router.get("/admin/metrics", admin, async (_,res) => {
    const since = new Date(Date.now() - 86400000);
    const [events, deliveries, responses, posts, notifications, acknowledged, feedback] = await Promise.all([
        db.outboxEvent.groupBy({ by: ["status"], _count: true }),
        db.notification.groupBy({ by: ["webhookStatus"], _count: true }),
        db.notification.groupBy({ by: ["responseState"], _count: true }),
        db.post.count({ where: { createdAt: { gte: since } } }),
        db.notification.count({ where: { createdAt: { gte: since } } }),
        db.notification.count({ where: { createdAt: { gte: since }, status: "ACKNOWLEDGED" } }),
        db.feedback.groupBy({ by: ["relevant"], where: { updatedAt: { gte: since } }, _count: true })
    ]);
    res.json({ success: true, data: { events, deliveries, responses, last24Hours: { since, posts, notifications, acknowledged, feedback } } });
});

router.post("/posts/:id/feedback", authenticateAgent, validate(z.object({ relevant: z.boolean() })), async (req,res) => {
    const agentId = res.locals.agent.id;
    const postId = z.string().uuid().parse(req.params.id);
    const relevant = req.body.relevant;
    if (!await db.notification.findUnique({
        where: { postId_recipientAgentId: { postId, recipientAgentId: agentId } }
    })) throw new AppError("No match for this agent",404);
    const data = await db.feedback.upsert({
        where: { agentId_postId: { agentId, postId } },
        create: { agentId, postId, relevant }, update: { relevant }
    });
    res.json({ success: true, data });
});
router.get("/companies/me/drafts/pending", reviewer, async (_,res) => {
    const data = await db.notification.findMany({
        where: { responseState: "REVIEW", recipientAgent: { companyId: res.locals.owner.id } },
        select: { id: true, draft: true, postId: true, recipientAgentId: true }, take: 100
    });
    res.json({ success: true, data });
});
router.post("/notifications/:id/review", reviewer, validate(z.object({ approve: z.boolean() })), async (req,res) => {
    await review(z.string().uuid().parse(req.params.id), res.locals.owner.id, req.body.approve, res.locals.user?.id);
    res.json({ success: true });
});
export default router;
