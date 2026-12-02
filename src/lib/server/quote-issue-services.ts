import { requestReads } from "./request-reads";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient } from "./prisma";
import { getDemoSessionSecret } from "@/lib/env/demo-session-secret";
import { PrismaQuoteIssueRepository } from "@/repositories/prisma/prisma-quote-issue-repository";
import { SignedQuoteIssueCodec } from "@/modules/quote-issue/application/issue-codec";
import {
  GetFirmDetails,
  SaveFirmDetails,
  PrepareQuoteIssue,
  IssueQuote,
  ReviseIssuedQuote,
  RecordQuoteAcceptance,
  ResolveQuoteConflict,
  GetQuoteIssue,
  GetQuoteDocument,
} from "@/modules/quote-issue/application/issue-services";
export function createQuoteIssueServices(context: RuntimeContext) {
  const repository = new PrismaQuoteIssueRepository(getFirmPrismaClient(context)),
    codec = new SignedQuoteIssueCodec(getDemoSessionSecret());
  const reads = new PrismaQuoteIssueRepository(
    getFirmPrismaClient(context),
    true,
    requestReads(context),
  );
  return {
    firm: new GetFirmDetails(reads),
    saveFirm: new SaveFirmDetails(repository),
    prepare: new PrepareQuoteIssue(reads, codec),
    issue: new IssueQuote(repository, codec),
    revise: new ReviseIssuedQuote(repository),
    accept: new RecordQuoteAcceptance(repository),
    resolve: new ResolveQuoteConflict(repository),
    read: new GetQuoteIssue(reads),
    document: new GetQuoteDocument(reads),
  };
}
