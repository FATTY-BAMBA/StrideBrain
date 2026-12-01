import { expect, it, vi } from "vitest";
import { GetWorkspaceAccount } from "@/modules/runtime-context/get-workspace-account";
import { localePreferenceCookie, preferredLocale } from "@/modules/localization/locale-preference";
import { jobContext } from "../projects/job-fixture";
const context = jobContext();
it("localizes only the authenticated member's own account; project capabilities are not required", async () => {
  const account = {
    membershipId: context.membershipId,
    organizationId: context.organizationId,
    personId: context.userId,
    person: { nameEn: "Member", nameZhTw: "成員" },
    organization: { nameEn: "Firm", nameZhTw: "公司" },
  };
  const repository = { getOwnAccount: vi.fn().mockResolvedValue(account) };
  const service = new GetWorkspaceAccount(repository);
  expect(await service.execute({ ...context, locale: "zh-TW", capabilities: new Set() })).toEqual({
    person: "成員",
    organization: "公司",
  });
  for (const change of [
    { organizationId: "other" },
    { membershipId: "other" },
    { personId: "other" },
  ]) {
    repository.getOwnAccount.mockResolvedValue({ ...account, ...change });
    expect(await service.execute(context)).toBeNull();
  }
  repository.getOwnAccount.mockRejectedValue(new Error("unavailable"));
  expect(await service.execute(context)).toBeNull();
});
it("uses only supported persistent locale values, with no identity or authority in the cookie", () => {
  expect(preferredLocale("zh-TW")).toBe("zh-TW");
  expect(preferredLocale("en")).toBe("en");
  expect(preferredLocale("en; role=admin")).toBe("zh-TW");
  expect(localePreferenceCookie("en", true)).toBe(
    "stridebrain_locale=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
  );
});

import { LoadWorkspaceContext } from "@/modules/runtime-context/load-workspace-context";
import type { ReadUnitPort } from "@/repositories/ports/read-unit";
it("shares the shell unit and recovers each independent result after its failure", async () => {
  let units = 0;
  const reads: ReadUnitPort = {
    async run(_context, work) {
      units++;
      return work();
    },
  };
  const account = {
    membershipId: context.membershipId,
    organizationId: context.organizationId,
    personId: context.userId,
    person: { nameEn: "Member", nameZhTw: "成員" },
    organization: { nameEn: "Firm", nameZhTw: "公司" },
  };
  const lists = { read: vi.fn().mockResolvedValue(context.firmLists) };
  const accounts = { getOwnAccount: vi.fn().mockResolvedValue(account) };
  const loader = new LoadWorkspaceContext(lists, accounts, reads);
  expect((await loader.execute(context)).account).toEqual(account);
  expect(units).toBe(1);
  lists.read.mockRejectedValue(Error("catalog unavailable"));
  const noLists = await loader.execute(context);
  expect(noLists.context.organizationId).toBe(context.organizationId);
  expect(noLists.context.firmLists).toBeUndefined();
  expect(noLists.account).toEqual(account);
  expect(units).toBe(4);
  lists.read.mockResolvedValue(context.firmLists);
  accounts.getOwnAccount.mockRejectedValue(Error("account unavailable"));
  const noAccount = await loader.execute(context);
  expect(noAccount.context.firmLists).toEqual(context.firmLists);
  expect(noAccount.account).toBeNull();
  expect(units).toBe(7);
});
