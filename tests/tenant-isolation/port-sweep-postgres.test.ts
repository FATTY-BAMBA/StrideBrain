import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { PrismaProjectRepository } from "@/repositories/prisma/prisma-project-repository";
import { PrismaProjectWorkspaceRepository } from "@/repositories/prisma/prisma-project-workspace-repository";
import { PrismaComparableProjectRepository } from "@/repositories/prisma/prisma-comparable-project-repository";
import { PrismaComparisonRunRepository } from "@/repositories/prisma/prisma-comparison-run-repository";
import { PrismaEconomicsEnrichmentRunRepository } from "@/repositories/prisma/prisma-economics-enrichment-run-repository";
import { PrismaLatestProjectComparisonRepository } from "@/repositories/prisma/prisma-latest-project-comparison-repository";
import { PrismaEvidencePanelRepository } from "@/repositories/prisma/prisma-evidence-panel-repository";
import { PrismaClientRepository } from "@/repositories/prisma/prisma-client-repository";
import { PrismaClientJobsRepository } from "@/repositories/prisma/prisma-client-jobs-repository";
import { PrismaProjectSiteAddressRepository } from "@/repositories/prisma/prisma-project-site-address-repository";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { PrismaAssistantRepository } from "@/repositories/prisma/prisma-assistant-repository";
import { PrismaPriceListRepository } from "@/repositories/prisma/prisma-price-list-repository";
import { PrismaPeople } from "@/repositories/prisma/prisma-people";
import { PrismaQuoteIssueRepository } from "@/repositories/prisma/prisma-quote-issue-repository";
import { PrismaInternalReviewRepository } from "@/repositories/prisma/prisma-internal-review-repository";
import { createAssistantServices } from "@/lib/server/assistant-services";
import { PrismaFirmListsRepository } from "@/repositories/prisma/prisma-firm-lists-repository";
import { PrismaProjectListRepository } from "@/repositories/prisma/prisma-project-list-repository";
import { PrismaWorkspaceAccountRepository } from "@/repositories/prisma/prisma-workspace-account-repository";
const test = process.env.DATABASE_URL ? it : it.skip;
test("firm A port reads and addressed writes treat existing firm B ids exactly like missing ids", async () => {
  const f = await assistantDatabase();
  try {
    const c = await f.actor("membership_horizon_admin"),
      db = getFirmPrismaClient(c);
    const project = (
      await f.sql.query(
        `SELECT id,"businessKey" FROM "Project" WHERE "organizationId"='org_northern' ORDER BY id LIMIT 1`,
      )
    ).rows[0];
    const client = (
      await f.sql.query(
        `SELECT id,"businessKey" FROM "Client" WHERE "organizationId"='org_northern' LIMIT 1`,
      )
    ).rows[0];
    const comparison = (
      await f.sql.query(
        `SELECT id FROM "ComparisonRun" WHERE "organizationId"='org_northern' LIMIT 1`,
      )
    ).rows[0];
    const quote = (
      await f.sql.query(
        `SELECT id FROM "QuoteVersion" WHERE "organizationId"='org_northern' LIMIT 1`,
      )
    ).rows[0];
    expect(project && client && comparison && quote).toBeTruthy();
    // These descriptors name actual second-firm records, never inferred from a result.
    // Every addressed check proves existence with the owner connection immediately first.
    const targets = new Map<string, readonly [string, string]>([
      [project.id, ["Project", "id"]],
      [project.businessKey, ["Project", "businessKey"]],
      [client.businessKey, ["Client", "businessKey"]],
      [comparison.id, ["ComparisonRun", "id"]],
      [quote.id, ["QuoteVersion", "id"]],
      ["evidence_northern", ["EvidenceReference", "id"]],
      ["NORTHERN-CONFLICT", ["EvidenceConflict", "conflictKey"]],
      ["economics_northern", ["EconomicsEnrichmentRun", "id"]],
      ["membership_northern_owner", ["Membership", "id"]],
      ["NORTHERN-PROPOSAL", ["ProposedAction", "businessKey"]],
      ["NORTHERN-ACTION", ["Action", "businessKey"]],
      ["00000000-0000-4000-8000-000000000087", ["InternalReviewReceipt", "idempotencyKey"]],
      ["00000000-0000-4000-8000-000000000088", ["AuditEvent", "idempotencyKey"]],
    ]);
    async function assertForeignTarget(id: string) {
      const target = targets.get(id);
      if (!target) throw new Error(`UNDECLARED_SWEEP_TARGET:${id}`);
      const [table, column] = target;
      const result = await f.sql.query(
        `SELECT 1 FROM "${table}" WHERE "organizationId"=$1 AND "${column}"=$2`,
        ["org_northern", id],
      );
      expect(result.rowCount, `Existing firm B ${table}.${column}: ${id}`).toBe(1);
    }
    async function check(label: string, id: string, read: (id: string) => Promise<unknown>) {
      await assertForeignTarget(id);
      if (label === "evidence.sources") await assertForeignTarget("evidence_northern");
      if (label === "evidence.conflict") await assertForeignTarget("NORTHERN-CONFLICT");
      if (label === "evidence.factor") await assertForeignTarget(project.businessKey);
      if (label === "review.runs") {
        await assertForeignTarget(project.id);
        await assertForeignTarget("economics_northern");
      }
      expect(await read(id), label).toEqual(await read("missing-isolation-record"));
    }
    const workspace = new PrismaProjectWorkspaceRepository(db as never),
      home = new PrismaHomeDeskRepository(db),
      people = new PrismaPeople(db),
      assistant = new PrismaAssistantRepository(db);
    const cases: [string, string, (id: string) => Promise<unknown>][] = [
      [
        "project.get",
        project.businessKey,
        (id) => new PrismaProjectRepository(db as never).getAuthorizedByBusinessKey(c, id),
      ],
      ...(
        [
          "getProjectContext",
          "getCurrentQuote",
          "getCurrentForecast",
          "getCurrentActual",
          "listSupplierOffers",
          "listOpenActions",
        ] as const
      ).map(
        (method) =>
          [method, project.id, (id: string) => workspace[method](c.organizationId, id)] as [
            string,
            string,
            (id: string) => Promise<unknown>,
          ],
      ),
      [
        "workspace.evidence",
        project.id,
        (id) => workspace.listEvidence(c.organizationId, id, "AUTHORIZED"),
      ],
      [
        "workspace.conflicts",
        "evidence_northern",
        (id) => workspace.listOpenEvidenceConflicts(c.organizationId, [id]),
      ],
      [
        "comparison.profile",
        project.id,
        (id) =>
          new PrismaComparableProjectRepository(db as never).getActiveComparisonProfile(c, id),
      ],
      [
        "comparison.saved",
        comparison.id,
        (id) => new PrismaComparisonRunRepository(db as never).getAuthorizedResult(c, id),
      ],
      [
        "economics.saved",
        "economics_northern",
        (id) => new PrismaEconomicsEnrichmentRunRepository(db as never).getAuthorizedResult(c, id),
      ],
      [
        "comparison.latest",
        project.id,
        (id) => new PrismaLatestProjectComparisonRepository(db as never).findLatest(c, id),
      ],
      [
        "evidence.sources",
        comparison.id,
        (id) =>
          new PrismaEvidencePanelRepository(db as never).getAuthorizedSources(c, id, [
            "evidence_northern",
          ]),
      ],
      [
        "evidence.factor",
        comparison.id,
        (id) =>
          new PrismaEvidencePanelRepository(db as never).getAuthorizedFactor(
            c,
            id,
            project.businessKey,
            "AREA_SIMILARITY",
          ),
      ],
      [
        "evidence.conflict",
        comparison.id,
        (id) =>
          new PrismaEvidencePanelRepository(db as never).getAuthorizedConflict(
            c,
            id,
            "NORTHERN-CONFLICT",
          ),
      ],
      ["client.get", client.businessKey, (id) => new PrismaClientRepository(db).get(c, id)],
      [
        "client.jobs",
        client.businessKey,
        (id) => new PrismaClientJobsRepository(db).list(c, id, 1),
      ],
      [
        "site.read",
        project.businessKey,
        (id) => new PrismaProjectSiteAddressRepository(db).read(c, id),
      ],
      [
        "site.update",
        project.businessKey,
        (id) =>
          new PrismaProjectSiteAddressRepository(db).updateWithAudit(c, {
            businessKey: id,
            siteAddress: "Synthetic",
            expectedSiteAddress: "",
            idempotencyKey: "00000000-0000-4000-8000-000000000001",
          }),
      ],
      ["home.decisions", project.id, (id) => home.listDecisionSources(c, [id], new Date())],
      ["home.compared", project.id, (id) => home.listComparedProjectIds(c, [id])],
      ["home.closed", project.id, (id) => home.listClosedJobs(c, [id])],
      ["assistant.policy", project.businessKey, (id) => assistant.jobPolicy(c, id)],
      ["assistant.references", project.businessKey, (id) => assistant.readableReferences(c, [id])],
      ["people.invitation", "membership_northern_owner", (id) => people.invitation(c, id)],
      [
        "people.change",
        "membership_northern_owner",
        (id) =>
          people.change(c, {
            operation: "deactivate",
            membershipId: id,
            idempotencyKey: "00000000-0000-4000-8000-000000000001",
          }),
      ],
      [
        "prices.suggest",
        project.businessKey,
        (id) =>
          new PrismaPriceListRepository(db).read(c, {
            mode: "SUGGEST",
            projectKey: id,
            search: "stone",
            unit: "",
            page: 1,
          }),
      ],
    ];
    for (const [label, id, read] of cases) await check(label, id, read);
    const tools = createAssistantServices(c).tools;
    for (const name of [
      "get_job",
      "get_quote_status",
      "get_saved_comparison",
      "get_comparison_category_price_ranges",
    ] as const) {
      const read = (key: string) => tools.execute(c, { name, arguments: { projectKey: key } });
      await check(name, project.businessKey, read);
    }
    for (const read of [
      () => new PrismaProjectListRepository(db as never).listReadableProjects(c),
      () => new PrismaFirmListsRepository(db).read(c),
      () => new PrismaWorkspaceAccountRepository(db).getOwnAccount(c),
      () => people.read(c),
      () => home.readHomeSettings(c),
      () => new PrismaClientRepository(db).list(c, { search: "", page: 1 }),
      () =>
        new PrismaPriceListRepository(db).read(c, {
          mode: "LIST",
          search: "",
          unit: "",
          page: 1,
          projectKey: null,
        }),
    ]) {
      expect(
        (await f.sql.query(`SELECT 1 FROM "Organization" WHERE id=$1`, ["org_northern"])).rowCount,
      ).toBe(1);
      await assertForeignTarget(project.businessKey);
      await assertForeignTarget(client.businessKey);
      const json = JSON.stringify(await read());
      for (const value of [
        "org_northern",
        "PRJ-NORTH-001",
        "PRJ-NORTH-002",
        "Northern Showroom",
        "北境展示店",
      ])
        expect(json).not.toContain(value);
    }
    await new PrismaQuoteIssueRepository(db).transaction(async (tx) => {
      for (const [label, id, read] of [
        ["quote.job", project.businessKey, (id: string) => tx.getJob(c, id)],
        ["quote.issue", project.businessKey, (id: string) => tx.loadIssueState(c, id)],
        ["quote.document", quote.id, (id: string) => tx.document(c, id)],
        [
          "quote.receipt",
          "00000000-0000-4000-8000-000000000088",
          (id: string) => tx.receipt(c, id),
        ],
        ["quote.comparison", comparison.id, (id: string) => tx.getStoredComparison(c, id)],
      ] as const)
        await check(label, id, read);
    });
    await new PrismaInternalReviewRepository(db).transaction(async (tx) => {
      for (const [label, id, read] of [
        ["review.project", project.id, (id: string) => tx.getProject(c, id)],
        ["review.proposal", "NORTHERN-PROPOSAL", (id: string) => tx.findProposal(c, id, false)],
        ["review.action", "NORTHERN-ACTION", (id: string) => tx.findAction(c, id)],
        [
          "review.receipt",
          "00000000-0000-4000-8000-000000000087",
          (id: string) => tx.getReceiptRecord(c, id),
        ],
        ["review.actions", project.id, (id: string) => tx.listActionMetadata(c, id)],
        [
          "review.runs",
          comparison.id,
          (id: string) => tx.getRunState(c, project.id, id, "economics_northern"),
        ],
      ] as const)
        await check(label, id, read);
    });
  } finally {
    await f.close();
  }
});
