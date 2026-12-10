import { afterEach, expect, it, vi } from "vitest";
import { SupabaseArtworkStorage } from "@/lib/storage/supabase-artwork-storage";
import { artworkStorageConfiguration } from "@/lib/storage/artwork-storage-configuration";
import { reportArtworkStorageFailure } from "@/lib/storage/artwork-storage-failure";
import { artworkAction } from "@/app/[locale]/projects/[projectKey]/artwork/actions";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  send: vi.fn<(event: unknown) => Promise<boolean>>(async () => true),
  execute: vi.fn(),
}));
vi.mock("@/lib/telemetry/sentry", () => ({ sendErrorEvent: mocks.send }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const requestId = "12345678-1234-4123-8123-123456789abc";
vi.mock("@/lib/server/runtime-context", () => ({
  resolveServerRuntimeContext: async () => ({ requestId: "12345678-1234-4123-8123-123456789abc" }),
}));
vi.mock("@/lib/server/artwork-services", () => ({
  artworkServices: () => ({ execute: mocks.execute }),
}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const env = {
  STRIDEBRAIN_STORAGE_URL: "https://storage.example.invalid",
  STRIDEBRAIN_STORAGE_KEY: "private-key",
  STRIDEBRAIN_STORAGE_BUCKET: "private-bucket",
};
it.each([
  {},
  { ...env, STRIDEBRAIN_STORAGE_URL: "not-a-url" },
  { ...env, STRIDEBRAIN_STORAGE_KEY: "bad\nkey" },
  { ...env, STRIDEBRAIN_STORAGE_BUCKET: "" },
  { ...env, STRIDEBRAIN_STORAGE_URL: "https://user:password@example.invalid/?secret=x" },
])("rejects missing or invalid storage configuration without revealing values", async (bad) => {
  expect(artworkStorageConfiguration(bad)).toBeNull();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(new SupabaseArtworkStorage(bad, requestId).upload("private-path")).rejects.toThrow(
    "STORAGE_CONFIGURATION_REQUIRED",
  );
  expect(fetcher).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.parse(log.mock.calls[0]![0])).toEqual({
    event: "ARTWORK_STORAGE_FAILURE",
    code: "STORAGE_CONFIGURATION_REQUIRED",
    operation: "upload",
    status: null,
    providerCode: null,
    requestId,
  });
});
it.each(["upload", "download", "info", "remove"] as const)(
  "scrubs provider failures for %s and reports the identical fields",
  async (operation) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              statusCode: "403",
              code: "AccessDenied",
              message:
                "private-key private-path secret.pdf org_secret person_secret https://secret.invalid/?token=secret",
            }),
            { status: 403, headers: { "content-type": "application/json" } },
          ),
      ),
    );
    const storage = new SupabaseArtworkStorage(env, requestId);
    const call =
      operation === "download"
        ? storage.download("private-path", "secret.pdf")
        : storage[operation]("private-path");
    const failure = await call.catch((e) => e);
    await reportArtworkStorageFailure(failure, operation, requestId);
    expect(log).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    const event = JSON.parse(log.mock.calls[0]![0]);
    expect(event).toEqual({
      event: "ARTWORK_STORAGE_FAILURE",
      code: "STORAGE_UNAVAILABLE",
      operation,
      status: 403,
      providerCode: "AccessDenied",
      requestId,
    });
    expect(mocks.send.mock.calls[0]![0]).toMatchObject({
      tags: { ...event, request_id: requestId },
    });
    expect(JSON.stringify([log.mock.calls, mocks.send.mock.calls])).not.toMatch(
      /private-key|private-path|secret\.pdf|org_secret|person_secret|token=secret/,
    );
  },
);
it("does not trust arbitrary provider codes or request ids", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await reportArtworkStorageFailure(
    { code: "person-secret", status: 999, message: "private-key" },
    "info",
    "secret-person",
  );
  const event = JSON.parse(log.mock.calls[0]![0]);
  expect(event.providerCode).toBeNull();
  expect(event.status).toBeNull();
  expect(event.requestId).toMatch(/^[a-f0-9-]{36}$/);
  expect(JSON.stringify(mocks.send.mock.calls)).not.toMatch(
    /person-secret|secret-person|private-key/,
  );
});
it("action logs an unexpected storage-operation error and never repeats an adapter event", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.execute.mockRejectedValueOnce(new Error("private-key path person"));
  expect(await artworkAction("en", "private-job", { operation: "download" })).toEqual({
    kind: "UNAVAILABLE",
  });
  expect(log).toHaveBeenCalledTimes(1);
  const failure = await reportArtworkStorageFailure(new Error("secret"), "upload", requestId);
  mocks.execute.mockRejectedValueOnce(failure);
  expect(await artworkAction("en", "private-job", { operation: "prepare" })).toEqual({
    kind: "UNAVAILABLE",
  });
  expect(log).toHaveBeenCalledTimes(2);
  expect(mocks.send).toHaveBeenCalledTimes(2);
});
