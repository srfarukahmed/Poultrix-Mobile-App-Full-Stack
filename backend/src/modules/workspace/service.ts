import { createHash } from "node:crypto";
import { Commands, Meta } from "../../db/models.js";
import {
  loadWorkspace,
  persistWorkspace,
  transaction,
  accountDto,
} from "../../db/connection.js";
import type { Config } from "../../config.js";
import type { Principal } from "../auth/service.js";
import type { Workspace } from "../../domain/types.js";
import { assert, stable, HttpError } from "../../lib/errors.js";
import { commandSchema, executeProposal } from "./engine.js";
import { snapshot, signImages } from "./snapshot.js";
export class WorkspaceService {
  constructor(private config: Config) {}
  async read(principal: Principal) {
    return transaction(async (session) => {
      const full = await loadWorkspace(session),
        actor = full.users.find((u) => u.id === principal.account._id);
      assert(
        actor &&
          actor.status === "Active" &&
          actor.role === principal.account.role,
        "Account permissions changed.",
        401,
      );
      return snapshot(full, actor, this.config);
    });
  }
  async command(principal: Principal, input: unknown) {
    const body = commandSchema.parse(input);
    const fingerprint = createHash("sha256").update(stable(body)).digest("hex");
    const result = await transaction(async (session) => {
      const previous = await Commands.findOne({
        actor: principal.account._id,
        requestId: body.requestId,
      })
        .session(session)
        .lean();
      if (previous) {
        assert(
          previous.actorRole === principal.account.role &&
            previous.authVersion === principal.account.authVersion,
          "Account permissions changed since the original request.",
          409,
        );
        assert(
          previous.fingerprint === fingerprint,
          "Request ID was already used for a different operation.",
          409,
        );
        return previous.response as Workspace;
      }
      const before = await loadWorkspace(session);
      const actor = before.users.find((u) => u.id === principal.account._id);
      assert(
        actor &&
          actor.status === "Active" &&
          actor.role === principal.account.role,
        "Account permissions changed.",
        401,
      );
      if (body.revision !== before.revision)
        throw new HttpError(
          409,
          "REVISION_CONFLICT",
          "Workspace changed. Reload and try again.",
        );
      const locked = await Meta.findOneAndUpdate(
        { _id: "global", revision: Number(body.revision.slice(1)) },
        { $inc: { revision: 1 } },
        { session, returnDocument: "after" },
      );
      if (!locked)
        throw new HttpError(409, "REVISION_CONFLICT", "Workspace changed.");
      const after = await executeProposal(before, actor, body, this.config);
      after.revision = `r${locked.revision}`;
      await persistWorkspace(before, after, session);
      const response = snapshot(
        after,
        after.users.find((u) => u.id === actor.id)!,
        this.config,
        false,
      );
      assert(
        Buffer.byteLength(JSON.stringify(response)) < 8 * 1024 * 1024,
        "Workspace exceeds the snapshot size limit. Contact the administrator.",
      );
      await Commands.create(
        [
          {
            actor: actor.id,
            actorRole: principal.account.role,
            authVersion: principal.account.authVersion,
            requestId: body.requestId,
            fingerprint,
            response,
            expiresAt: new Date(Date.now() + 7 * 86400000),
          },
        ],
        { session },
      );
      return response;
    });
    return signImages(result, this.config);
  }
}
