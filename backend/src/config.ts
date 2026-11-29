import "dotenv/config";
import path from "node:path";
import { z } from "zod";
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(12),
  ACCESS_TOKEN_SECRET: z.string().min(48),
  MEDIA_SIGNING_SECRET: z.string().min(48),
  PUBLIC_BASE_URL: z.url().default("http://localhost:5000"),
  CORS_ORIGINS: z.string().default("http://localhost:8081"),
  ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  MEDIA_ROOT: z.string().default("./storage/media"),
  MEDIA_STORAGE: z.enum(["mongo","disk"]).default("mongo"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: z.enum(["true", "false"]).default("false"),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  GOOGLE_CLIENT_IDS: z.string().default(""),
  MAIL_FROM: z.string().default("Poultrix <no-reply@poultrix.local>"),
  RESET_PASSWORD_URL: z.url().optional(),
});
export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const v = envSchema.parse(env);
  if (
    v.ACCESS_TOKEN_SECRET === v.MEDIA_SIGNING_SECRET ||
    /replace-with|example|changeme/i.test(
      v.ACCESS_TOKEN_SECRET + " " + v.MEDIA_SIGNING_SECRET,
    )
  )
    throw new Error(
      "Generate distinct random authentication and media secrets.",
    );
  if (
    v.NODE_ENV === "production" &&
    (!v.PUBLIC_BASE_URL.startsWith("https://") || v.CORS_ORIGINS.includes("*"))
  )
    throw new Error("Production requires HTTPS and explicit CORS origins.");
  if (
    v.NODE_ENV === "production" &&
    v.RESET_PASSWORD_URL &&
    !v.RESET_PASSWORD_URL.startsWith("https://")
  )
    throw new Error("Production reset links must use HTTPS.");
  return {
    ...v,
    googleClientIds: v.GOOGLE_CLIENT_IDS.split(",").map(s => s.trim()).filter(Boolean),
    MEDIA_ROOT: path.resolve(v.MEDIA_ROOT),
    origins: v.CORS_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    PUBLIC_BASE_URL: v.PUBLIC_BASE_URL.replace(/\/$/, ""),
  };
}
export type Config = ReturnType<typeof loadConfig>;
