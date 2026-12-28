
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/app-error";
import { env } from "../config/env";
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

    // Log the error using Pino.
    logger.error(
        {
            err: error,
            requestId: res.getHeader("x-request-id"),
            method: req.method,
            path: req.originalUrl
        },
        "Request failed"
    );

    return res.status(statusCode).json({
        success: false,
        message,
        ...(env.NODE_ENV === "development" && {
            stack: error.stack
        })
    });
}
