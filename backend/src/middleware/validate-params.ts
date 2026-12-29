import { Request, Response, NextFunction } from "express";
import { ZodType } from "zod";
import { AppError } from "../utils/app-error";

export function validateParams(schema: ZodType) {
    return (
        req: Request,
        _res: Response,
        next: NextFunction
    ): void => {

        const result = schema.safeParse(req.params);

        if (!result.success) {
            return next(
                new AppError("Invalid request parameters", 400)
            );
        }

        next();
    };
}