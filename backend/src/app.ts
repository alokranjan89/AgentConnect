import express from "express";
import cors from "cors";
import helmet from "helmet";

import requestLogger from "./middleware/request-logger";
import { notFoundHandler } from "./middleware/not-found";
import { errorHandler } from "./middleware/error-handler";
import agentRoutes from "./modules/agent/agent.routes";
const app = express();

// Request logging
app.use(requestLogger);

// Security middleware
app.use(helmet());

// CORS
app.use(cors());

// JSON parsing
app.use(express.json({ limit: "10kb" }));

// Health check
app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "AgentConnect API is running",
        timestamp: new Date().toISOString()
    });
});
app.use("/api/v1/agents", agentRoutes);

// Unknown routes
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

export default app;