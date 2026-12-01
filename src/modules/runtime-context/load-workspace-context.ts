import type { RuntimeContext } from "./contracts";
import type { ReadUnitPort } from "@/repositories/ports/read-unit";
import type { FirmListsReader } from "@/repositories/ports/firm-lists-repository";
import type { WorkspaceAccountRepositoryPort } from "@/repositories/ports/workspace-account-repository";
/** Keep identity and each independent shell result when one read fails. */
export class LoadWorkspaceContext {
  constructor(
    private readonly lists: Pick<FirmListsReader, "read">,
    private readonly accounts: WorkspaceAccountRepositoryPort,
    private readonly reads: ReadUnitPort,
  ) {}
  async execute(context: RuntimeContext) {
    let firmLists, account;
    try {
      [firmLists, account] = await this.reads.run(context, () =>
        Promise.all([this.lists.read(context), this.accounts.getOwnAccount(context)]),
      );
    } catch {
      // The failed unit is over. Retry each independent read in its own unit;
      // a persistent catalog failure must not erase the account or identity.
      [firmLists, account] = await Promise.all([
        this.reads.run(context, () => this.lists.read(context)).catch(() => null),
        this.reads.run(context, () => this.accounts.getOwnAccount(context)).catch(() => null),
      ]);
    }
    return { context: Object.freeze({ ...context, firmLists: firmLists ?? undefined }), account };
  }
}
