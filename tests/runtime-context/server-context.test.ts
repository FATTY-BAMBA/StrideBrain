import { beforeEach, expect, it, vi } from "vitest";
import { jobContext } from "../projects/job-fixture";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  lists: vi.fn(),
  account: vi.fn(),
  units: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/modules/sign-in/domain/policy", () => ({ signInMode: () => "real" }));
vi.mock("@/lib/server/real-identity", () => ({ realIdentityState: mocks.identity }));
vi.mock("@/lib/server/prisma", () => ({
  getFirmPrismaClient: () => ({}),
  runFirmReads: mocks.units,
  readLoader: (_context: unknown, service: object) =>
    new Proxy(service, {
      get:
        (target, key) =>
        (...args: unknown[]) =>
          mocks.units(_context, () => Reflect.get(target, key).apply(target, args)),
    }),
}));
vi.mock("@/repositories/prisma/prisma-firm-lists-repository", () => ({
  PrismaFirmListsRepository: class {
    read = mocks.lists;
  },
}));
vi.mock("@/repositories/prisma/prisma-workspace-account-repository", () => ({
  PrismaWorkspaceAccountRepository: class {
    getOwnAccount = mocks.account;
  },
}));
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { loadWorkspaceAccount } from "@/lib/server/workspace-account";
const context = jobContext();
beforeEach(() => {
  vi.clearAllMocks();
  mocks.identity.mockResolvedValue({ context });
  mocks.lists.mockResolvedValue(context.firmLists);
  mocks.units.mockImplementation(async (_c, work) => work());
  mocks.account.mockResolvedValue({
    organizationId: context.organizationId,
    membershipId: context.membershipId,
    personId: context.userId,
    person: { nameEn: "Member", nameZhTw: "成員" },
    organization: { nameEn: "Firm", nameZhTw: "公司" },
  });
});
it("context resolution used by actions and routes reads lists in one unit and never the account", async () => {
  expect(await resolveServerRuntimeContext()).toEqual(context);
  expect(mocks.lists).toHaveBeenCalledOnce();
  expect(mocks.units).toHaveBeenCalledOnce();
  expect(mocks.account).not.toHaveBeenCalled();
});
it("a failed catalog read preserves identity without retrying or reading the account", async () => {
  mocks.lists.mockRejectedValue(Error("unavailable"));
  expect(await resolveServerRuntimeContext()).toEqual({ ...context, firmLists: undefined });
  expect(mocks.lists).toHaveBeenCalledOnce();
  expect(mocks.account).not.toHaveBeenCalled();
});
it("the layout account loader uses its own unit after context resolution", async () => {
  expect(await loadWorkspaceAccount("en")).toEqual({ person: "Member", organization: "Firm" });
  expect(mocks.units).toHaveBeenCalledTimes(2);
  expect(mocks.account).toHaveBeenCalledOnce();
});
it("account failure leaves context available and does not retry", async () => {
  mocks.account.mockRejectedValue(Error("unavailable"));
  expect(await loadWorkspaceAccount("en")).toBeNull();
  expect(mocks.account).toHaveBeenCalledOnce();
  expect(await resolveServerRuntimeContext()).toEqual(context);
});
