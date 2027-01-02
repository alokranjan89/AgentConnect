
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/app-error";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import logger from "../config/logger";

export function errorHandler(
    error: Error,
    req: Request,
    res: Response,
    _next: NextFunction
) {
    let statusCode = 500;
    let message = "Internal server error";

    if (error instanceof AppError) {
        statusCode = error.statusCode;
        message = error.message;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") { statusCode = 409; message = "Duplicate request or existing record"; }
        if (error.code === "P2025") { statusCode = 404; message = "Resource not found"; }
        if (error.code === "P2023") { statusCode = 400; message = "Invalid identifier"; }
    }
    if (error instanceof ZodError || (error instanceof SyntaxError && "body" in error)) {
        statusCode = 400;
        message = "Invalid request";
    }
    if ("status" in error && error.status === 413) {
        statusCode = 413;
        message = "Request too large";
    }
    logger.error(
        {
            statusCode, errorName: error.name,
            requestId: res.getHeader("x-request-id"),
            method: req.method,
            path: req.path.startsWith("/api/auth/") ? "/api/auth" : req.path
        },
        "Request failed"
    );

    return res.status(statusCode).json({
        success: false,
        message
    });
}
