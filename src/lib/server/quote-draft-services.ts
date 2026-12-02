import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient } from "./prisma";
import { getDemoSessionSecret } from "@/lib/env/demo-session-secret";
import { PrismaQuoteDraftRepository } from "@/repositories/prisma/prisma-quote-draft-repository";
import { SignedDraftPreparationCodec } from "@/modules/quote-draft/application/preparation-codec";
import { PrepareQuoteDraft } from "@/modules/quote-draft/application/prepare-quote-draft";
import { SaveQuoteDraft } from "@/modules/quote-draft/application/save-quote-draft";
import { GetQuoteDraft } from "@/modules/quote-draft/application/get-quote-draft";
import { GetQuoteDraftEvidence } from "@/modules/quote-draft/application/get-quote-draft-evidence";
import { PreviewQuoteTotals } from "@/modules/quote-draft/application/preview-quote-totals";
export function createQuoteDraftServices(context: RuntimeContext) {
  const repository = new PrismaQuoteDraftRepository(getFirmPrismaClient(context));
  const reads = new PrismaQuoteDraftRepository(
    getFirmPrismaClient(context),
    true,
    requestReads(context),
  );
  // The configured server signing secret is reused with a separate MAC domain.
  const codec = new SignedDraftPreparationCodec(getDemoSessionSecret());
  return {
    prepare: new PrepareQuoteDraft(reads, codec),
    save: new SaveQuoteDraft(repository, codec),
    read: new GetQuoteDraft(reads),
    evidence: new GetQuoteDraftEvidence(reads, codec),
    totals: new PreviewQuoteTotals(reads),
  };
}
