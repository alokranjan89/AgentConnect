import type { RequestHandler, Response } from "express";
import type { CompanyRole } from "@prisma/client";
import { z } from "zod";
import db from "../config/database";
import { AppError } from "../utils/app-error";

const rank: Record<CompanyRole,number> = { VIEWER:0, MEMBER:1, ADMIN:2, OWNER:3 };

export function assertRole(res: Response, minimum: CompanyRole) {
    const role: CompanyRole | undefined = res.locals.role;
    if (!role || rank[role]<rank[minimum]) throw new AppError("Insufficient workspace permissions",403);
}

// Resolve the authenticated user's membership afresh, never trust a role or company from the browser.
export const resolveWorkspace:RequestHandler=async (req,res,next)=>{
    const companyId=z.string().uuid().parse(req.get("x-workspace-id"));
    const member=await db.membership.findUnique({
        where:{companyId_userId:{companyId,userId:res.locals.user.id},company:{archivedAt:null}},
        select:{role:true,company:{select:{id:true,name:true}}}
    });
    if(!member)throw new AppError("Workspace access denied",403);
    res.locals.role=member.role;
    res.locals.owner=member.company;
    next();
};

export const managementOnly:RequestHandler=(_,res,next)=>{
    if(res.locals.user)assertRole(res,"ADMIN");
    next();
};

export const machineOnly:RequestHandler=(_,res,next)=>{
    if(res.locals.user)throw new AppError("This endpoint requires an agent API key",403);
    next();
};
