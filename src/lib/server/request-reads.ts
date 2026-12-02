import { cache } from "react";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { RequestReads } from "@/repositories/ports/request-reads";

// React discards this store at the end of the render. No process-wide map or row cache.
const renderStore = cache(() => new Map<string, RequestReads>());
export function createRequestReads(identity: RuntimeContext): RequestReads {
  const values = new Map<string, Promise<unknown>>();
  return {
    owns: (actor) =>
      actor.requestId === identity.requestId &&
      actor.organizationId === identity.organizationId &&
      actor.membershipId === identity.membershipId &&
      actor.userId === identity.userId &&
      actor.role === identity.role &&
      actor.sessionId === identity.sessionId &&
      actor.capabilities === identity.capabilities &&
      actor.assignedProjectIds === identity.assignedProjectIds &&
      actor.projectAssignments === identity.projectAssignments,
    read<T>(key: string, load: () => Promise<T>): Promise<T> {
      let result = values.get(key);
      if (!result) {
        result = load().catch((error: unknown) => {
          if (values.get(key) === result) values.delete(key);
          throw error;
        });
        values.set(key, result);
      }
      return result as Promise<T>;
    },
  };
}
/** Called only after resolving fresh server identity. It adds nothing to RuntimeContext. */
export function registerRequestIdentity(identity: RuntimeContext) {
  const store = renderStore();
  if (!store.has(identity.requestId)) store.set(identity.requestId, createRequestReads(identity));
}
export function requestReads(context: RuntimeContext): RequestReads | undefined {
  const reads = renderStore().get(context.requestId);
  return reads?.owns(context) ? reads : undefined;
}
