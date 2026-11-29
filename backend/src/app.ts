import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import {pipeline} from "node:stream/promises";
import mongoose from "mongoose";
import { ZodError } from "zod";
import type { Config } from "./config.js";
import { AuthService, type Principal } from "./modules/auth/service.js";
import { WorkspaceService } from "./modules/workspace/service.js";
import { uploadMedia, mediaFile } from "./modules/media/service.js";
import { HttpError } from "./lib/errors.js";
import { MARKETS } from "./modules/market/service.js";
import { MarketHub } from "./modules/market/hub.js";
import { GoogleAuthService, type GoogleVerifier } from "./modules/auth/google.js";
import { Media } from "./db/models.js";
import { signedMediaUrl } from "./modules/workspace/snapshot.js";
export function createApp(config: Config, marketPrices = new MarketHub(), googleVerifier?:GoogleVerifier) {
  const app = express();
  app.disable("x-powered-by");
  if (config.TRUST_PROXY_HOPS) app.set("trust proxy", config.TRUST_PROXY_HOPS);
  app.set("json escape", true);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use((req, res, next) => {
    res.set("X-Request-ID", randomUUID());
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        callback(null, !origin || config.origins.includes(origin));
      },
      credentials: false,
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  const limit = (max: number) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: config.NODE_ENV === "test" ? 10000 : max,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: "RATE_LIMIT",
            message: "Too many requests. Try again later.",
          },
        });
      },
    });
  app.use("/api", limit(600));
  const smallJson = express.json({ limit: "512kb", strict: true }),
    imageJson = express.json({ limit: "8mb", strict: true });
  app.use((req, res, next) =>
    (req.path === "/api/v1/media" ? imageJson : smallJson)(req, res, next),
  );
  app.use(express.urlencoded({ extended: false, limit: "5kb" }));
  const auth = new AuthService(config),
    workspace = new WorkspaceService(config);
  const protect = async (req: Request, res: Response, next: NextFunction) => {
    res.locals.principal = await auth.authenticate(req.get("Authorization"));
    next();
  };
  const principal = (res: Response) => res.locals.principal as Principal;
  app.get("/health", (_req, res) =>
    res.json({ status: "ok", service: "poultrix-api" }),
  );
  app.get("/ready", async (_req, res) => {
    if (mongoose.connection.readyState !== 1)
      return res.status(503).json({ status: "unavailable" });
    await mongoose.connection.db!.admin().ping();
    res.json({ status: "ready" });
  });
  const router = express.Router();
  router.get("/auth/providers",(_req,res)=>res.json({google:{enabled:config.googleClientIds.length>0,clientId:config.googleClientIds[0] || null}}));
  const google = new GoogleAuthService(config,auth,googleVerifier);
  router.post("/auth/google/challenge",limit(30),async(_req,res)=>res.json(await google.challenge()));
  router.post("/auth/google",limit(30),async(req,res)=>res.json(await google.login(req.body)));
  router.post("/auth/google/link",protect,limit(15),async(req,res)=>{await google.link(principal(res).account._id,req.body);res.sendStatus(204);});
  router.get("/market-prices/markets", protect, (_req, res) =>
    res.json({ district: "Dhaka", markets: MARKETS }),
  );
  router.get("/market-prices", protect, limit(60), async (req, res) => {
    res.json(await marketPrices.report(req.query));
  });
  router.post("/auth/register", limit(20), async (req, res) => {
    res.status(201).json(await auth.register(req.body));
  });
  router.post("/auth/login", limit(30), async (req, res) => {
    res.json(await auth.login(req.body));
  });
  router.post("/auth/refresh", limit(120), async (req, res) => {
    res.json(await auth.refresh(req.body));
  });
  router.post("/auth/logout", async (req, res) => {
    await auth.logout(req.body);
    res.sendStatus(204);
  });
  router.post("/auth/recover", limit(10), async (req, res) => {
    res.json(await auth.recover(req.body));
  });
  router.post("/auth/reset", limit(15), async (req, res) => {
    await auth.reset(req.body);
    if (req.is("application/x-www-form-urlencoded"))
      res
        .type("html")
        .send(
          '<!doctype html><html lang="en"><meta charset="utf-8"><title>Poultrix</title><h1>Password updated</h1><p>Return to Poultrix and sign in with your new password.</p></html>',
        );
    else res.sendStatus(204);
  });
  router.post("/auth/password", protect, limit(20), async (req, res) => {
    await auth.changePassword(principal(res), req.body);
    res.sendStatus(204);
  });
  router.get("/workspace", protect, async (_req, res) =>
    res.json(await workspace.read(principal(res))),
  );
  router.post("/workspace/commands", protect, async (req, res) =>
    res.json(await workspace.command(principal(res), req.body)),
  );
  router.post("/media", protect, limit(60), async (req, res) =>
    res
      .status(201)
      .json(await uploadMedia(principal(res).account._id, req.body, config)),
  );
  router.get("/media/:id/url",protect,async(req,res)=>{
    const id=String(req.params.id);
    if(!/^[a-f0-9-]{36}$/.test(id))throw new HttpError(422,"VALIDATION","Invalid image reference.");
    const own=await Media.exists({_id:id,owner:principal(res).account._id});
    if(!own){
      const visible=await workspace.read(principal(res));
      const contains=(value:unknown):boolean=>{
        if(Array.isArray(value))return value.some(contains);
        if(!value || typeof value!=="object")return false;
        return Object.entries(value).some(([key,v])=>{
          if(key==="photo" && typeof v==="string"){
            try{return new URL(v).pathname===`/api/v1/media/${id}`;}catch{return false;}
          }
          return typeof v==="object" && contains(v);
        });
      };
      if(!contains(visible))throw new HttpError(403,"FORBIDDEN","Image is not available to this account.");
    }
    res.json({url:signedMediaUrl(id,config)});
  });
  router.get("/media/:id", async (req, res) => {
    const item = await mediaFile(
      String(req.params.id),
      String(req.query.expires || ""),
      String(req.query.signature || ""),
      config,
    );
    res.set("Cache-Control", "private, max-age=60");
    res.type(item.mime);
    if(item.stream)await pipeline(item.stream,res);
    else res.sendFile(item.file!, { dotfiles: "allow" });
  });
  app.use("/api/v1", router);
  app.get("/reset-password", (req, res) => {
    const token =
      typeof req.query.token === "string" &&
      /^[a-f0-9]{64}$/.test(req.query.token)
        ? req.query.token
        : "";
    res
      .type("html")
      .send(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Poultrix — Reset password</title><body><main><h1>Reset your Poultrix password</h1><form method="post" action="/api/v1/auth/reset"><input type="hidden" name="token" value="${token}"><label>New password (8–128 characters)<input type="password" name="newPassword" minlength="8" maxlength="128" autocomplete="new-password" required></label><button type="submit">Update password</button></form></main></body></html>`,
      );
  });
  app.use((_req, res) =>
    res
      .status(404)
      .json({ error: { code: "NOT_FOUND", message: "Endpoint not found." } }),
  );
  app.use((error: any, req: Request, res: Response, _next: NextFunction) => {
    if(res.headersSent){_next(error);return;}
    let status = 500,
      code = "INTERNAL_ERROR",
      message = "The server could not complete this request.",
      fieldErrors: Record<string, string> | undefined;
    if (error instanceof HttpError) {
      status = error.status;
      code = error.code;
      message = error.message;
    } else if (error instanceof ZodError) {
      status = 422;
      code = "VALIDATION";
      message = "Check the submitted information.";
      fieldErrors = Object.fromEntries(
        error.issues.map((i) => [i.path.join("."), i.message]),
      );
    } else if (error?.code === 11000) {
      status = 409;
      code = "DUPLICATE";
      message = "This record already exists.";
    } else if (error?.status === 404) {
      status = 404;
      code = "NOT_FOUND";
      message = "Resource not found.";
    } else if (error?.type === "entity.too.large") {
      status = 413;
      code = "PAYLOAD_TOO_LARGE";
      message = "Request is too large.";
    } else if (error instanceof SyntaxError && "body" in error) {
      status = 400;
      code = "INVALID_JSON";
      message = "Invalid JSON body.";
    } else if (
      error instanceof Error &&
      ["INVALID_IMAGE", "INVALID_IMAGE_URL"].includes(error.message)
    ) {
      status = 422;
      code = "INVALID_IMAGE";
      message = "Upload a valid JPEG, PNG or WebP image.";
    }
    if (status === 500)
      console.error(
        JSON.stringify({
          requestId: res.get("X-Request-ID"),
          error: error?.name || "Error",
          path: req.path,
        }),
      );
    res.status(status).json({
      error: {
        code,
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
        requestId: res.get("X-Request-ID"),
      },
    });
  });
  return app;
}
