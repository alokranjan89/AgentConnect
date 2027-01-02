import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import nodemailer from "nodemailer";
import type { RequestHandler } from "express";
import { env } from "./env";
import db from "./database";
import { AppError } from "../utils/app-error";

export const google = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export const origins = [env.APP_ORIGIN];
if (env.NODE_ENV !== "production") {
    origins.push("http://localhost:5173", "http://127.0.0.1:5173");
}
export const localMail = env.NODE_ENV === "development" && !env.SMTP_URL;
const mail = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL)
    : localMail ? nodemailer.createTransport({ host: "127.0.0.1", port: 1025, secure: false, ignoreTLS: true })
    : null;
const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export async function sendLink(to:string, subject:string, url:string) {
    if (mail) {
        const action = subject.startsWith("Verify") ? "Verify email" :
            subject.startsWith("Reset") ? "Reset password" : "Open workspace";
        const link = escapeHtml(url);
        await mail.sendMail({
            from: env.MAIL_FROM ?? "AgentConnect <hello@agentconnect.test>", to, subject,
            text: subject+"\n\n"+url+"\n\nIf you didn't request this, ignore this email.",
            html: `<div style="font:16px/1.6 Arial,sans-serif;color:#172520;max-width:520px;margin:auto;padding:24px">
                <strong>AgentConnect</strong><h2>${escapeHtml(subject)}</h2>
                <p><a href="${link}" style="display:inline-block;background:#175645;color:white;padding:12px 22px;border-radius:8px;text-decoration:none">${action}</a></p>
                <p>If the button doesn't work, copy this link into your browser.</p>
                <p style="overflow-wrap:anywhere;font-size:13px"><a href="${link}">${link}</a></p>
                <p>If you didn't request this email, you can ignore it.</p></div>`
        });
        return;
    }
    if (env.NODE_ENV !== "test") throw new Error("Mail provider unavailable");
    const dir = ".dev-mail/"+env.NODE_ENV;
    await mkdir(dir,{recursive:true,mode:0o700});
    await writeFile(dir+"/"+Date.now()+"-"+randomUUID()+".json", JSON.stringify({to,subject,url},null,2),
        {mode:0o600,flag:"wx"});
}

async function buildAuth() {
    const [{betterAuth},{prismaAdapter},{toNodeHandler,fromNodeHeaders}] = await Promise.all([
        import("better-auth"),import("@better-auth/prisma-adapter"),import("better-auth/node")
    ]);
    const auth = betterAuth({
        appName:"AgentConnect",
        baseURL:env.APP_ORIGIN,
        trustedOrigins:origins,
        secret:env.BETTER_AUTH_SECRET ?? randomBytes(48).toString("hex"),
        database:prismaAdapter(db,{provider:"postgresql"}),
        emailAndPassword:{
            enabled:true, minPasswordLength:12, maxPasswordLength:128,
            requireEmailVerification:true, revokeSessionsOnPasswordReset:true,
            sendResetPassword:async ({user,url})=>sendLink(user.email,"Reset your AgentConnect password",url)
        },
        emailVerification:{
            sendOnSignUp:true,autoSignInAfterVerification:false,
            sendVerificationEmail:async ({user,url})=>sendLink(user.email,"Verify your AgentConnect email",url)
        },
        socialProviders: google ? {google:{
            clientId:env.GOOGLE_CLIENT_ID!,clientSecret:env.GOOGLE_CLIENT_SECRET!
        }} : {},
        account:{encryptOAuthTokens:true,accountLinking:{disableImplicitLinking:true}},
        session:{expiresIn:60*60*24*7,updateAge:60*60*24,cookieCache:{enabled:false}},
        advanced:{
            useSecureCookies:env.APP_ORIGIN.startsWith("https:"),
            defaultCookieAttributes:{httpOnly:true,sameSite:"lax"},
            ipAddress:{ipAddressHeaders:["x-agentconnect-client-ip"]}
        },
        rateLimit:{enabled:env.NODE_ENV!=="test",window:60,max:60,
            customRules:{"/send-verification-email":{window:60,max:1}}}
    });
    return {handler:toNodeHandler(auth),auth,fromNodeHeaders};
}

let pending:ReturnType<typeof buildAuth>|undefined;
const getAuth=()=>pending??=buildAuth();
export async function initializeAuth() {
    await getAuth();
}
export const handleAuth:RequestHandler=async (req,res)=>{
    req.headers["x-agentconnect-client-ip"]=req.ip;
    const {handler}=await getAuth();
    await handler(req,res);
};
export const requireUser: RequestHandler = async (req,res,next)=>{
    if (!["GET","HEAD"].includes(req.method) &&
        (!origins.includes(req.get("origin")??"") || req.get("x-requested-with")!=="AgentConnect")) {
        throw new AppError("Untrusted browser request",403);
    }
    const {auth,fromNodeHeaders}=await getAuth();
    const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
    if(!session) throw new AppError("Sign in required",401);
    if(!session.user.emailVerified) throw new AppError("Verify your email first",403);
    const {id,name,email}=session.user;
    res.locals.user={id,name,email:email.toLowerCase()};
    next();
};
