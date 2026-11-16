import { randomUUID } from "node:crypto";
import { Accounts, Records, Meta } from "../db/models.js";
import { initialState } from "../domain/index.js";
import { hashPassword } from "../lib/passwords.js";
import { transaction, collections } from "../db/connection.js";
import { assert } from "../lib/errors.js";
export async function provisionAdmin(
  email: string,
  name: string,
  password: string,
) {
  assert(
    /^\S+@\S+\.\S+$/.test(email) &&
      name.trim().length >= 2 &&
      password.length >= 12 &&
      password.length <= 128,
    "Admin requires a valid email, name and password of 12–128 characters.",
  );
  const passwordHash = await hashPassword(password);
  await transaction(async (session) => {
    await Meta.updateOne(
      { _id: "global" },
      { $inc: { revision: 1 } },
      { session },
    );
    await Accounts.create(
      [
        {
          _id: randomUUID(),
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role: "Admin",
          passwordHash,
          status: "Active",
          verification: "Verified",
        },
      ],
      { session },
    );
  });
}
export async function seedDemo(password: string) {
  assert(
    password.length >= 8 && password.length <= 128,
    "Set DEMO_PASSWORD (8–128 characters).",
  );
  assert(
    (await Accounts.countDocuments()) === 0,
    "Demo seed requires an empty account collection; existing data will not be overwritten.",
  );
  const state = initialState();
  const hashes = await Promise.all(
    state.users.map(() => hashPassword(password)),
  );
  await transaction(async (session) => {
    await Meta.updateOne(
      { _id: "global" },
      { $inc: { revision: 1 } },
      { session },
    );
    for (const [index, user] of state.users.entries()) {
      const { id, owner, password: ignored, ...fields } = user;
      await Accounts.create(
        [{ _id: id, ...fields, passwordHash: hashes[index], authVersion: 0 }],
        { session },
      );
    }
    for (const kind of collections)
      for (const row of state[kind])
        if (kind === "categories")
          await Records.updateOne(
            { kind, key: row.id },
            {
              $setOnInsert: {
                kind,
                key: row.id,
                owner: "system",
                data: { ...row, owner: "system" },
              },
            },
            { session, upsert: true },
          );
        else
          await Records.create(
            [{ kind, key: row.id, owner: row.owner, data: row }],
            { session },
          );
  });
}
