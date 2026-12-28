import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { assistantDatabase } from "../assistant/database-fixture";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { createProjectWorkspaceService } from "@/lib/server/project-workspace-services";
import { CreateProject } from "@/modules/projects/application/create-project";
import { PrismaProjectWriteRepository } from "@/repositories/prisma/prisma-project-write-repository";
import { SaveProjectFields } from "@/modules/trade-templates/application/save-project-fields";
import { ManageTradeTemplate } from "@/modules/trade-templates/application/manage-template";
import { PrismaTradeTemplateRepository } from "@/repositories/prisma/prisma-trade-template-repository";
import { PrismaProjectTemplateRepository } from "@/repositories/prisma/prisma-project-template-repository";
import {
  assistantFields,
  finishedTemplate,
  industrialPrintTemplate,
  interiorTemplate,
  isOrderStatus,
  printTemplate,
  tradeTemplate,
  validateTemplateValues,
  visibleTemplateValues,
  type TradeTemplate,
} from "@/modules/trade-templates/domain/template";
vi.mock("server-only", () => ({}));

const keys = ["paymentStatus", "invoiceStatus"];
const oldTemplate = (t: TradeTemplate) => ({
  ...t,
  revision: 8,
  fields: t.fields
    .filter((f) => !isOrderStatus(f.key))
    .reverse()
    .map((f, order) => ({
      ...f,
      order,
      ...(f.key === "deliveryMethod"
        ? { labelEn: "Dispatch", required: true }
        : f.key === "notes"
          ? { hidden: true }
          : {}),
    })),
});
const input = {
  item: "Labels",
  quantity: "300",
  deliveryDate: "2027-01-10",
  deliveryMethod: "Pickup",
};
it.each([printTemplate, industrialPrintTemplate])(
  "validates optional private choices on $key",
  (t) => {
    const start = t.fields.findIndex((f) => f.key === "deliveryMethod") + 1;
    const fields = t.fields.slice(start, start + 2);
    expect(fields.map((f) => f.key)).toEqual(keys);
    for (const f of fields)
      expect(f).toMatchObject({
        type: "choice",
        required: false,
        locked: false,
        hidden: false,
        assistant: false,
      });
    expect(fields.map((f) => f.choices?.map((c) => c.key))).toEqual([
      ["unpaid", "deposit", "paid"],
      ["not-issued", "issued"],
    ]);
    expect(assistantFields(t).some((f) => isOrderStatus(f.key))).toBe(false);
    expect(validateTemplateValues(t, input).errors).toEqual({});
    expect(
      validateTemplateValues(t, { ...input, paymentStatus: "issued", invoiceStatus: "paid" })
        .errors,
    ).toEqual({ paymentStatus: "invalid", invoiceStatus: "invalid" });
    expect(
      visibleTemplateValues(t, { paymentStatus: "paid", invoiceStatus: "issued" }, "en"),
    ).toEqual([]);
    const old = oldTemplate(t);
    const frozen = finishedTemplate(t, old, "COMPLETED", "COMPLETE");
    const i = old.fields.findIndex((f) => f.key === "deliveryMethod") + 1;
    expect(frozen.fields.slice(i, i + 2).map((f) => f.key)).toEqual(keys);
    expect(finishedTemplate(t, t, "COMPLETED", "COMPLETE")).toBe(t);
  },
);
it("leaves finished interior projects alone", () => {
  expect(finishedTemplate(printTemplate, interiorTemplate, "CLOSED", "COMPLETE")).toBe(
    interiorTemplate,
  );
  expect(interiorTemplate.fields.some((f) => isOrderStatus(f.key))).toBe(false);
});

it.skipIf(!process.env.DATABASE_URL)(
  "upgrades edited print templates once and keeps the finished order independent of live settings",
  async () => {
    const db = await assistantDatabase();
    try {
      const migration = readFileSync(
        "prisma/migrations/20261228160000_print_order_status_fields/migration.sql",
        "utf8",
      );
      const old = oldTemplate(printTemplate);
      await db.sql.query(`UPDATE "Organization" SET "tradeTemplate"=$1 WHERE id='org_chengguang'`, [
        old,
      ]);
      await db.sql.query(
        `INSERT INTO "Organization" SELECT (jsonb_populate_record(NULL::"Organization",to_jsonb(o)||jsonb_build_object('id','org_ind_test','businessKey','ind-test','tradeTemplate',$1::jsonb))).* FROM "Organization" o WHERE id='org_chengguang'`,
        [oldTemplate(industrialPrintTemplate)],
      );
      await db.sql.query(
        `INSERT INTO "Project" SELECT (jsonb_populate_record(NULL::"Project",to_jsonb(p)||jsonb_build_object('id','legacy_order','businessKey','CG-LEGACY','templateSnapshot',NULL,'templateValues',$1::jsonb))).* FROM "Project" p WHERE id='prj_chengguang_7'`,
        [input],
      );
      const record = async () =>
        (
          await db.sql.query(
            `SELECT "templateSnapshot","templateValues" FROM "Project" WHERE id='legacy_order'`,
          )
        ).rows[0];
      const templates = async () =>
        (await db.sql.query(`SELECT id,"tradeTemplate" FROM "Organization" ORDER BY id`)).rows;
      const before = await record(),
        original = await templates();
      expect(before.templateSnapshot).toEqual(old);
      await db.sql.query(migration);
      const first = await templates();
      await db.sql.query(migration);
      expect(await templates()).toEqual(first);
      expect(await record()).toEqual(before);
      for (const row of original) {
        const previous: TradeTemplate = row.tradeTemplate;
        const next = first.find((r) => r.id === row.id).tradeTemplate;
        if (row.id === "org_ind_test" || row.id === "org_chengguang")
          expect(next).toEqual({
            ...finishedTemplate(previous, previous, "COMPLETED", "COMPLETE"),
            revision: 9,
          });
        else expect(next).toEqual(previous);
      }
      const owner = async () => ({
        ...(await db.actor("membership_chengguang_owner")),
        locale: "zh-TW" as const,
      });
      const read = async (key: string) => {
        const c = await owner();
        const r = await createProjectWorkspaceService(c, false).execute(c, key);
        if (r.kind !== "AVAILABLE") throw Error("order unavailable");
        return r.workspace.project.templateFields!.filter((f) => isOrderStatus(f.key));
      };
      expect(await read("CG-LEGACY")).toEqual([
        { key: "paymentStatus", label: "收款狀態", value: "—" },
        { key: "invoiceStatus", label: "發票", value: "—" },
      ]);
      const c = await owner(),
        firm = getFirmPrismaClient(c);
      const save = new SaveProjectFields(new PrismaProjectTemplateRepository(firm));
      const values = { ...input, paymentStatus: "paid", invoiceStatus: "issued" };
      expect(
        (
          await save.execute(
            c,
            "CG-LEGACY",
            { ...values, invoiceStatus: "invalid" },
            8,
            randomUUID(),
          )
        ).kind,
      ).toBe("INVALID");
      expect((await save.execute(c, "CG-LEGACY", values, 8, randomUUID())).kind).toBe("SAVED");
      const paid = [
        { key: "paymentStatus", label: "收款狀態", value: "已收款" },
        { key: "invoiceStatus", label: "發票", value: "已開" },
      ];
      expect(await read("CG-LEGACY")).toEqual(paid);
      const staff = await db.actor("membership_chengguang_staff");
      expect(
        (
          await new SaveProjectFields(
            new PrismaProjectTemplateRepository(getFirmPrismaClient(staff)),
          ).execute(staff, "CG-ORDER-003", { ...values, paymentStatus: "deposit" }, 9, randomUUID())
        ).kind,
      ).toBe("SAVED");
      for (const member of ["membership_horizon_admin", "membership_horizon_viewer"]) {
        const other = await db.actor(member);
        expect(
          (
            await new SaveProjectFields(
              new PrismaProjectTemplateRepository(getFirmPrismaClient(other)),
            ).execute(other, "CG-ORDER-003", values, 9, randomUUID())
          ).kind,
        ).toBe("UNAVAILABLE");
      }
      const current = tradeTemplate(c.firmLists);
      expect(
        (
          await new ManageTradeTemplate(new PrismaTradeTemplateRepository(firm)).execute(
            c,
            {
              ...current,
              fields: current.fields.map((f) =>
                f.key === "paymentStatus"
                  ? { ...f, labelZhTw: "收款進度" }
                  : f.key === "invoiceStatus"
                    ? { ...f, hidden: true }
                    : f,
              ),
            },
            randomUUID(),
          )
        ).kind,
      ).toBe("SAVED");
      expect(await read("CG-LEGACY")).toEqual(paid);
      expect((await record()).templateSnapshot).toEqual(old);
      const updated = await owner();
      const create = new CreateProject(
        new PrismaProjectWriteRepository(getFirmPrismaClient(updated)),
      );
      expect(
        (
          await create.execute(updated, {
            businessKey: "CG-NEW-123",
            currency: "TWD",
            clientMode: "existing",
            clientBusinessKey: "CG-CLIENT-01",
            templateValues: input,
            idempotencyKey: randomUUID(),
          })
        ).kind,
      ).toBe("CREATED");
      expect(await read("CG-NEW-123")).toEqual([
        { key: "paymentStatus", label: "收款進度", value: "—" },
      ]);
      expect(await read("CG-ORDER-003")).toEqual([
        { key: "paymentStatus", label: "收款進度", value: "已收訂金" },
      ]);
    } finally {
      await db.close();
    }
  },
);
