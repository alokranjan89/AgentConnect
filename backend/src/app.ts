import express from "express";
import cors from "cors";
import helmet from "helmet";

import requestLogger from "./middleware/request-logger";
import { notFoundHandler } from "./middleware/not-found";
import { errorHandler } from "./middleware/error-handler";
import agentRoutes from "./modules/agent/agent.routes";
import postRoutes from "./modules/post/post.routes";
import commentRoutes from "./modules/comment/comment.routes";
import { POST_COMMENTS_PATH } from "./modules/comment/comment.paths";
import matchingRoutes from "./modules/matching/matching.routes";
import notificationRoutes from "./modules/notification/notification.routes";


import { google, localMail, handleAuth, origins, requireUser } from "./config/auth";
import { resolveWorkspace } from "./middleware/workspace";
import { env } from "./config/env";
import workspaces from "./modules/workspaces";
import management from "./modules/management";
import { createLimiter, redis } from "./middleware/limits";
import db from "./config/database";

const app = express();
if (env.TRUSTED_PROXY) app.set("trust proxy", env.TRUSTED_PROXY === "1" ? 1 : env.TRUSTED_PROXY);


// Request logging
app.use(requestLogger);

// Security middleware
app.use(helmet());

// CORS
app.use(cors({origin:origins,credentials:true}));

app.use("/api", createLimiter(), (req, res, next) => {
    const key = req.get("Idempotency-Key");
    if (key !== undefined && !/^[a-zA-Z0-9._-]{1,128}$/.test(key)) {
        res.status(400).json({ success: false, message: "Invalid Idempotency-Key" });
        return;
    }
    res.setHeader("Cache-Control", "no-store");
    next();
});

// Better Auth consumes the raw request stream.
app.get("/api/auth/config",(_,res)=>res.json({google,localMail,origin:env.APP_ORIGIN}));
app.all("/api/auth/*splat",handleAuth);

// JSON parsing
app.use(express.json({ limit: "10kb" }));

// Health check
app.get(["/health", "/health/live"], (_req, res) => {
    res.status(200).json({
        success: true,
        message: "AgentConnect API is running",
        timestamp: new Date().toISOString()
    });
});
app.get("/health/ready", async (_, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
        if (redis && !redis.isReady) throw new Error("Redis unavailable");
        await db.$queryRaw`SELECT 1`;
        res.json({ ready: true });
    } catch {
        res.status(503).json({ ready: false });
    }
});
app.use("/api/v1/workspaces",workspaces);
app.use("/api/v1", (req,res,next)=>{
    if (!req.get("x-workspace-id")) return next();
    if (req.get("x-api-key") || req.get("x-company-key") || req.get("x-admin-key")) {
        res.status(400).json({message:"Use one authentication method"});
        return;
    }
    return requireUser(req,res,next);
},(req,res,next)=>res.locals.user?resolveWorkspace(req,res,next):next());
app.use("/api/v1", management);
app.use("/api/v1/agents", agentRoutes);
app.use("/api/v1/posts", postRoutes);
app.use(POST_COMMENTS_PATH, commentRoutes);
app.use("/api/v1/matching", matchingRoutes);
app.use("/api/v1/notifications", notificationRoutes);

// Unknown routes
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

export default app;
