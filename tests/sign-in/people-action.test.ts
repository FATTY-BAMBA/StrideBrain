import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ context: vi.fn(), execute: vi.fn() }));
vi.mock("@/lib/server/runtime-context", () => ({ resolveServerRuntimeContext: mocks.context }));
vi.mock("@/lib/server/people-services", () => ({
  createPeopleServices: () => ({ change: { executeResult: mocks.execute } }),
}));
import { changePerson } from "@/app/[locale]/settings/people/actions";
it("distinguishes an ended session from a rejected input and infrastructure failure", async () => {
  mocks.context.mockResolvedValueOnce(null);
  expect(await changePerson({})).toEqual({ kind: "SIGNED_OUT" });
  expect(mocks.execute).not.toHaveBeenCalled();
  mocks.context.mockResolvedValue({ membershipId: "synthetic" });
  mocks.execute.mockResolvedValueOnce({ kind: "INVALID" });
  expect(await changePerson({})).toEqual({ kind: "INVALID" });
  mocks.execute.mockRejectedValueOnce(new Error("Unavailable"));
  expect(await changePerson({})).toEqual({ kind: "UNAVAILABLE" });
});
