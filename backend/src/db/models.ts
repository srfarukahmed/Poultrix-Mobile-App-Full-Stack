import { Schema, model } from "mongoose";
import type { Entity, Role, Workspace } from "../domain/types.js";
const stringId = { type: String, required: true };
export interface Account {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Suspended";
  verification: string;
  phone?: string;
  address?: string;
  business?: string;
  photo?: string;
  notifications?: boolean;
  passwordHash: string;
  authVersion: number;
  createdAt: Date;
  googleSub?: string;
  googleOnly?: boolean;
  googleConnected?: boolean;
}
const accountSchema = new Schema<Account>(
  {
    _id: stringId,
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    role: {
      type: String,
      enum: ["Farmer", "Seller", "Buyer", "Admin"],
      required: true,
    },
    status: { type: String, enum: ["Active", "Suspended"], default: "Active" },
    verification: { type: String, default: "Pending" },
    phone: String,
    address: String,
    business: String,
    photo: String,
    notifications: { type: Boolean, default: true },
    passwordHash: { type: String, required: true, select: false },
    authVersion: { type: Number, default: 0, select: false },
    createdAt: { type: Date, default: Date.now },
    googleSub: { type: String, select: false },
    googleOnly: { type:Boolean,default:false },
    googleConnected: { type:Boolean,default:false },
  },
  { versionKey: false },
);
accountSchema.index({ googleSub: 1 }, { unique: true, partialFilterExpression: { googleSub: { $type: "string" } } });
export const Accounts = model<Account>("Account", accountSchema);
export const GoogleChallenges = model("GoogleChallenge",new Schema({
  _id: stringId, nonceHash: { type:String, required:true }, expiresAt: {type:Date,required:true},
},{versionKey:false}));
GoogleChallenges.schema.index({expiresAt:1},{expireAfterSeconds:0});
export interface StoredRecord {
  kind: string;
  key: string;
  owner: string;
  data: Entity;
}
const recordSchema = new Schema<StoredRecord>(
  {
    kind: { type: String, required: true },
    key: { type: String, required: true },
    owner: { type: String, required: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { versionKey: false },
);
recordSchema.index({ kind: 1, key: 1 }, { unique: true });
recordSchema.index(
  { "data.batchId": 1, "data.date": 1 },
  { unique: true, partialFilterExpression: { kind: "logs" } },
);
recordSchema.index(
  { "data.orderId": 1 },
  { unique: true, partialFilterExpression: { kind: "reviews" } },
);
recordSchema.index(
  { kind: 1, owner: 1, "data.productId": 1 },
  {
    unique: true,
    partialFilterExpression: { kind: { $in: ["cart", "saved"] } },
  },
);
export const Records = model<StoredRecord>("Record", recordSchema);
export const Meta = model(
  "WorkspaceMeta",
  new Schema(
    { _id: String, revision: { type: Number, default: 0 } },
    { versionKey: false },
  ),
);
export interface RefreshSession {
  _id: string;
  userId: string;
  family: string;
  hash: string;
  expiresAt: Date;
  revoked: boolean;
  authVersion: number;
  reason?: string;
}
const sessionSchema = new Schema<RefreshSession>(
  {
    _id: stringId,
    userId: { type: String, required: true, index: true },
    family: { type: String, required: true, index: true },
    hash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revoked: { type: Boolean, default: false },
    authVersion: { type: Number, required: true },
    reason: String,
  },
  { versionKey: false },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Sessions = model<RefreshSession>("RefreshSession", sessionSchema);
const resetSchema = new Schema(
  {
    hash: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
  },
  { versionKey: false },
);
resetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Resets = model("PasswordReset", resetSchema);
const commandSchema = new Schema(
  {
    actor: { type: String, required: true },
    actorRole: { type: String, required: true },
    authVersion: { type: Number, required: true },
    requestId: { type: String, required: true },
    fingerprint: { type: String, required: true },
    response: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);
commandSchema.index({ actor: 1, requestId: 1 }, { unique: true });
commandSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Commands = model("CommandResult", commandSchema);
export const Media = model(
  "Media",
  new Schema(
    {
      _id: stringId,
      owner: { type: String, required: true },
      file: { type: String, required: true },
      mime: { type: String, required: true },
        storage: {type:String,enum:["mongo","disk"]},
        gridId: String,
      createdAt: { type: Date, default: Date.now },
    },
    { versionKey: false },
  ),
);
export const MailJobs = model(
  "MailJob",
  new Schema(
    {
      to: { type: String, required: true },
      subject: String,
      text: String,
      status: {
        type: String,
        enum: ["pending", "sending", "sent", "failed"],
        default: "pending",
      },
      attempts: { type: Number, default: 0 },
      nextAttempt: { type: Date, default: Date.now },
      leaseUntil: Date,
      createdAt: { type: Date, default: Date.now },
      expiresAt: { type: Date, required: true },
    },
    { versionKey: false },
  ),
);
MailJobs.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
import { MarketReports } from "../modules/market/store.js";
export const models = [
  GoogleChallenges,
  MarketReports,
  Accounts,
  Records,
  Meta,
  Sessions,
  Resets,
  Commands,
  Media,
  MailJobs,
];
