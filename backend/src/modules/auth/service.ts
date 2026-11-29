import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { z } from "zod";
import type { ClientSession } from "mongoose";
import type { Config } from "../../config.js";
import {
  Accounts,
  Sessions,
  Resets,
  MailJobs,
  Meta,
  type Account,
} from "../../db/models.js";
import { transaction, loadWorkspace, accountDto } from "../../db/connection.js";
import {
  hashPassword,
  verifyPassword,
  tokenHash,
} from "../../lib/passwords.js";
import { assert, HttpError } from "../../lib/errors.js";
import { snapshot } from "../workspace/snapshot.js";
export const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
export const password = z.string().min(8).max(128);
export const loginSchema = z
  .object({ email, password: z.string().min(1).max(128) })
  .strict();
export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email,
    password,
    role: z.enum(["Farmer", "Seller", "Buyer"]),
  })
  .strict();
export const refreshSchema = z
  .object({ refreshToken: z.string().min(40).max(200) })
  .strict();
export interface Principal {
  account: Account;
  sessionId: string;
}
export class AuthService {
  private dummyHash = hashPassword(randomBytes(24).toString("hex"));
  constructor(private config: Config) {}
  async issue(
    account: Account,
    session: ClientSession,
    family: string = randomUUID(),
  ) {
    const id = randomUUID(),
      refreshToken = `${id}.${randomBytes(32).toString("hex")}`;
    await Sessions.create(
      [
        {
          _id: id,
          userId: account._id,
          family,
          hash: tokenHash(refreshToken),
          expiresAt: new Date(
            Date.now() + this.config.REFRESH_TOKEN_DAYS * 86400000,
          ),
          revoked: false,
          authVersion: account.authVersion || 0,
        },
      ],
      { session },
    );
    const user = accountDto(account);
    const workspace = snapshot(await loadWorkspace(session), user, this.config);
    const accessToken = jwt.sign(
      { ver: account.authVersion || 0, sid: id },
      this.config.ACCESS_TOKEN_SECRET,
      {
        subject: account._id,
        algorithm: "HS256",
        expiresIn: this.config.ACCESS_TOKEN_MINUTES * 60,
        issuer: "poultrix-api",
        audience: "poultrix-app",
      },
    );
    return {
      accessToken,
      refreshToken,
      user: workspace.users.find((u) => u.id === user.id)!,
      workspace,
    };
  }
  async login(input: unknown) {
    const body = loginSchema.parse(input);
    const account = await Accounts.findOne({ email: body.email })
      .select("+passwordHash +authVersion")
      .lean();
    // An equal-cost dummy hash avoids skipping the password KDF for unknown accounts.
    const valid = await verifyPassword(
      body.password,
      account?.passwordHash || (await this.dummyHash),
    );
    if (!account || !valid || account.googleOnly)
      throw new HttpError(
        401,
        "INVALID_CREDENTIALS",
        "Incorrect email or password.",
      );
    assert(account.status === "Active", "Account access is suspended.", 403);
    return transaction(async (session) => {
      const current = await Accounts.findById(account._id)
        .select("+authVersion")
        .session(session)
        .lean();
      assert(
        current && current.status === "Active",
        "Account access is suspended.",
        403,
      );
      assert(
        current.authVersion === account.authVersion,
        "Credentials changed. Sign in again.",
        401,
      );
      return this.issue(current, session);
    });
  }
  async register(input: unknown) {
    const body = registerSchema.parse(input);
    const passwordHash = await hashPassword(body.password);
    return transaction(async (session) => {
      await Meta.updateOne(
        { _id: "global" },
        { $inc: { revision: 1 } },
        { session },
      );
      const [account] = await Accounts.create(
        [
          {
            _id: randomUUID(),
            name: body.name,
            email: body.email,
            role: body.role,
            passwordHash,
            status: "Active",
            verification: "Pending",
            authVersion: 0,
          },
        ],
        { session },
      );
      return this.issue(account.toObject(), session);
    });
  }
  async authenticate(header: string | undefined): Promise<Principal> {
    if (!header?.startsWith("Bearer "))
      throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue.");
    try {
      const decoded = jwt.verify(
        header.slice(7),
        this.config.ACCESS_TOKEN_SECRET,
        {
          algorithms: ["HS256"],
          issuer: "poultrix-api",
          audience: "poultrix-app",
        },
      ) as jwt.JwtPayload;
      assert(
        typeof decoded.sub === "string" && typeof decoded.sid === "string",
        "Invalid session.",
        401,
      );
      const account = await Accounts.findById(decoded.sub)
        .select("+authVersion")
        .lean();
      const session = await Sessions.findById(decoded.sid).lean();
      assert(
        account &&
          account.status === "Active" &&
          account.authVersion === decoded.ver &&
          session &&
          !session.revoked &&
          session.userId === account._id &&
          session.authVersion === account.authVersion &&
          session.expiresAt > new Date(),
        "Session expired.",
        401,
      );
      return { account, sessionId: decoded.sid };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(401, "UNAUTHENTICATED", "Session expired.");
    }
  }
  async refresh(input: unknown) {
    const { refreshToken } = refreshSchema.parse(input);
    const hash = tokenHash(refreshToken);
    const result = await transaction(async (session) => {
      const old = await Sessions.findOne({ hash }).session(session).lean();
      if (!old || old.expiresAt < new Date()) return null;
      if (old.revoked) {
        await Sessions.updateMany(
          { family: old.family },
          { $set: { revoked: true, reason: "refresh-replay" } },
          { session },
        );
        return null;
      }
      const account = await Accounts.findById(old.userId)
        .select("+authVersion")
        .session(session)
        .lean();
      if (!account || account.status !== "Active") return null;
      if (old.authVersion !== account.authVersion) {
        await Sessions.updateMany(
          { family: old.family },
          { $set: { revoked: true, reason: "credentials-changed" } },
          { session },
        );
        return null;
      }
      const changed = await Sessions.updateOne(
        { _id: old._id, revoked: false },
        { $set: { revoked: true, reason: "rotated" } },
        { session },
      );
      if (changed.modifiedCount !== 1) return null;
      return this.issue(account, session, old.family);
    });
    if (!result)
      throw new HttpError(401, "INVALID_REFRESH", "Session expired.");
    return result;
  }
  async logout(input: unknown) {
    const { refreshToken } = refreshSchema.parse(input);
    const old = await Sessions.findOne({
      hash: tokenHash(refreshToken),
    }).lean();
    if (old)
      await Sessions.updateMany(
        { family: old.family },
        { $set: { revoked: true, reason: "logout" } },
      );
  }
  async changePassword(principal: Principal, input: unknown) {
    const body = z
      .object({
        currentPassword: z.string().min(1).max(128),
        newPassword: password,
      })
      .strict()
      .parse(input);
    const user = await Accounts.findById(principal.account._id)
      .select("+passwordHash")
      .lean();
    assert(
      user && (await verifyPassword(body.currentPassword, user.passwordHash)),
      "Current password is incorrect.",
      401,
    );
    const next = await hashPassword(body.newPassword);
    await transaction(async (session) => {
      const result = await Accounts.updateOne(
        { _id: user._id, passwordHash: user.passwordHash },
        { $set: { passwordHash: next }, $inc: { authVersion: 1 } },
        { session },
      );
      assert(
        result.modifiedCount === 1,
        "Password changed in another session.",
        409,
      );
      await Sessions.updateMany(
        { userId: user._id },
        { $set: { revoked: true, reason: "password-changed" } },
        { session },
      );
      await Resets.updateMany(
        { userId: user._id, used: false },
        { $set: { used: true } },
        { session },
      );
    });
  }
  async recover(input: unknown) {
    const body = z.object({ email }).strict().parse(input);
    const account = await Accounts.findOne({
      email: body.email,
      status: "Active",
    }).lean();
    if (account) {
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 1800000);
      await transaction(async (session) => {
        await Resets.updateMany(
          { userId: account._id, used: false },
          { $set: { used: true } },
          { session },
        );
        await Resets.create(
          [
            {
              userId: account._id,
              hash: tokenHash(token),
              expiresAt,
            },
          ],
          { session },
        );
        const link = new URL(
          this.config.RESET_PASSWORD_URL ||
            `${this.config.PUBLIC_BASE_URL}/reset-password`,
        );
        link.searchParams.set("token", token);
        await MailJobs.create(
          [
            {
              to: account.email,
              subject: "Reset your Poultrix password",
              text: `Use this one-time link within 30 minutes to reset your password:\n${link.toString()}\nIf you did not request this, ignore this email.`,
              expiresAt,
            },
          ],
          { session },
        );
      });
    }
    return {
      message: "If the account exists, recovery instructions will be sent.",
    };
  }
  async reset(input: unknown) {
    const body = z
      .object({
        token: z.string().regex(/^[a-f0-9]{64}$/),
        newPassword: password,
      })
      .strict()
      .parse(input);
    const hash = await hashPassword(body.newPassword);
    await transaction(async (session) => {
      const reset = await Resets.findOneAndUpdate(
        {
          hash: tokenHash(body.token),
          used: false,
          expiresAt: { $gt: new Date() },
        },
        { $set: { used: true } },
        { session, returnDocument: "after" },
      );
      assert(reset, "Recovery link is invalid or expired.", 400);
      await Resets.updateMany(
        { userId: reset.userId, used: false },
        { $set: { used: true } },
        { session },
      );
      await Accounts.updateOne(
        { _id: reset.userId },
        { $set: { passwordHash: hash,googleOnly:false }, $inc: { authVersion: 1 } },
        { session },
      );
      await Sessions.updateMany(
        { userId: reset.userId },
        { $set: { revoked: true, reason: "password-reset" } },
        { session },
      );
    });
  }
}
