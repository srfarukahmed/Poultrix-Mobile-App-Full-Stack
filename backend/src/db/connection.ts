import mongoose, { type ClientSession } from "mongoose";
import { randomUUID } from "node:crypto";
import type { Config } from "../config.js";
import { models, Records, Meta, Accounts } from "./models.js";
import { initialState } from "../domain/index.js";
import type { Workspace, User } from "../domain/types.js";
export async function connectDatabase(config: Config) {
  await mongoose.connect(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    await mongoose.disconnect();
    throw new Error(
      "MongoDB transactions require an Atlas cluster or replica set.",
    );
  }
  for (const m of models) await m.init();
  await Meta.updateOne(
    { _id: "global" },
    { $setOnInsert: { revision: 0 } },
    { upsert: true },
  );
  for (const row of initialState().categories)
    await Records.updateOne(
      { kind: "categories", key: row.id },
      {
        $setOnInsert: {
          kind: "categories",
          key: row.id,
          owner: "system",
          data: { ...row, owner: "system" },
        },
      },
      { upsert: true },
    );
}
export async function transaction<T>(
  fn: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return (await session.withTransaction(() => fn(session), {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary",
    }))!;
  } finally {
    await session.endSession();
  }
}
export const collections = Object.keys(initialState()).filter(
  (k) => Array.isArray(initialState()[k]) && k !== "users",
);
export function accountDto(a: Record<string, any>): User {
  return {
    id: String(a._id),
    owner: String(a._id),
    name: a.name,
    email: a.email,
    role: a.role,
    status: a.status,
    verification: a.verification,
    phone: a.phone || "",
    address: a.address || "",
    business: a.business || "",
    photo: a.photo,
    signInMethod: a.googleOnly ? "google" : "password",
    googleConnected: a.googleConnected === true,
    notifications: a.notifications !== false,
  };
}
export async function loadWorkspace(
  session?: ClientSession,
): Promise<Workspace> {
  const meta = await Meta.findById("global")
    .session(session || null)
    .lean();
  const users = await Accounts.find()
    .session(session || null)
    .lean();
  const records = await Records.find()
    .session(session || null)
    .lean();
  const result = {
    version: 1,
    feedUnitVersion: 2,
    revision: `r${meta?.revision || 0}`,
    users: users.map(accountDto),
  } as Workspace;
  for (const k of collections) result[k] = [];
  for (const row of records) result[row.kind]?.push(row.data);
  return result;
}
export async function persistWorkspace(
  before: Workspace,
  after: Workspace,
  session: ClientSession,
) {
  const writes: any[] = [];
  for (const kind of collections) {
    const old = new Map(before[kind].map((r: any) => [r.id, r]));
    const ids = new Set(after[kind].map((r: any) => r.id));
    for (const [id] of old)
      if (!ids.has(id))
        writes.push({ deleteOne: { filter: { kind, key: id } } });
    for (const row of after[kind])
      if (JSON.stringify(old.get(row.id)) !== JSON.stringify(row))
        writes.push({
          replaceOne: {
            filter: { kind, key: row.id },
            replacement: {
              kind,
              key: row.id,
              owner: row.owner,
              data: JSON.parse(JSON.stringify(row)),
            },
            upsert: true,
          },
        });
  }
  if (writes.length) await Records.bulkWrite(writes, { session });
  for (const user of after.users) {
    const prev = before.users.find((r) => r.id === user.id);
    if (prev && JSON.stringify(prev) !== JSON.stringify(user)) {
      const { id, owner, ...fields } = user;
      const invalidate = prev.role !== user.role || prev.status !== user.status;
      await Accounts.updateOne(
        { _id: id },
        { $set: fields, ...(invalidate ? { $inc: { authVersion: 1 } } : {}) },
        { session },
      );
      if (invalidate) {
        const { Sessions } = await import("./models.js");
        await Sessions.updateMany(
          { userId: id },
          { $set: { revoked: true, reason: "account-changed" } },
          { session },
        );
      }
    }
  }
}
export function event(
  state: Workspace,
  actor: User,
  name: string,
  description: string,
  before?: unknown,
  after?: unknown,
  notify = false,
  target = actor.id,
) {
  state.audit.unshift({
    id: randomUUID(),
    owner: actor.id,
    name,
    description,
    date: new Date().toISOString(),
    ...(before ? { before } : {}),
    ...(after ? { after } : {}),
  });
  if (notify)
    state.notifications.unshift({
      id: randomUUID(),
      owner: target,
      name,
      description,
      date: new Date().toISOString().slice(0, 10),
      read: false,
    });
}
