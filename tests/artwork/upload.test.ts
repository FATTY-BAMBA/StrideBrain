// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { UploadOptions } from "tus-js-client";
import { ArtworkPanel } from "@/components/artwork/artwork-panel";
import { printTemplate } from "@/modules/trade-templates/domain/template";
const mock = vi.hoisted(() => ({
  action: vi.fn(),
  start: vi.fn(),
  abort: vi.fn(async () => {}),
  options: null as UploadOptions | null,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/[locale]/projects/[projectKey]/artwork/actions", () => ({
  artworkAction: mock.action,
}));
vi.mock("tus-js-client", () => ({
  Upload: class {
    constructor(_file: File, options: UploadOptions) {
      mock.options = options;
    }
    start = mock.start;
    abort = mock.abort;
  },
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const host = document.createElement("div");
document.body.append(host);
let root = createRoot(host);
afterEach(async () => {
  await act(async () => root.unmount());
  host.replaceChildren();
  root = createRoot(host);
});
async function selectFile(delayed?: Promise<Record<string, unknown>>, bytes = 7 * 1048576) {
  mock.action.mockImplementation(async (_locale, _key, input) =>
    input.operation === "prepare"
      ? (delayed ?? {
          kind: "UPLOAD",
          versionId: "synthetic",
          token: "synthetic-token",
          bucket: "artwork",
          path: "org/synthetic/orders/order/version/file.pdf",
          tusEndpoint: "https://storage.example.invalid/tus",
        })
      : { kind: "SAVED" },
  );
  await act(async () =>
    root.render(
      createElement(ArtworkPanel, {
        view: {
          projectId: "order",
          reference: "SYN-001",
          stage: "APPROVED",
          clientName: "Synthetic",
          template: printTemplate,
          values: {},
          versions: [],
          canWrite: true,
          canRemove: true,
        },
        locale: "en",
        maxBytes: 50 * 1048576,
      }),
    ),
  );
  const input = host.querySelector<HTMLInputElement>("input[type=file]")!;
  expect(input.hidden).toBe(true);
  const picked = vi.spyOn(input, "click");
  await act(async () =>
    [...host.querySelectorAll("button")].find((b) => b.textContent === "Upload file")!.click(),
  );
  expect(picked).toHaveBeenCalledOnce();
  Object.defineProperty(input, "files", {
    value: [new File([new Uint8Array(bytes)], "synthetic.pdf", { type: "application/pdf" })],
  });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}
it("shows progress, leaves interrupted transfer unrecorded, and resumes before finalizing", async () => {
  await selectFile(undefined, 40 * 1048576);
  expect(host.textContent).toContain("synthetic.pdf");
  expect(mock.options).toMatchObject({
    headers: { "x-signature": "synthetic-token" },
    chunkSize: 6 * 1048576,
    storeFingerprintForResuming: false,
  });
  await act(async () => mock.options!.onProgress!(300, 700));
  expect(host.querySelector("progress")!.value).toBe(43);
  await act(async () => mock.options!.onError!(new Error("synthetic dropped connection")));
  expect(host.textContent).toContain("synthetic.pdf");
  expect(mock.action.mock.calls.some((c) => c[2].operation === "complete")).toBe(false);
  await act(async () =>
    [...host.querySelectorAll("button")].find((b) => b.textContent === "Resume upload")!.click(),
  );
  expect(mock.start).toHaveBeenCalledTimes(2);
  await act(async () =>
    mock.options!.onSuccess!({
      lastResponse: {
        getStatus: () => 204,
        getHeader: () => undefined,
        getBody: () => "",
        getUnderlyingObject: () => null,
      },
    }),
  );
  expect(mock.action.mock.calls.some((c) => c[2].operation === "complete")).toBe(true);
  expect(host.textContent).not.toContain("synthetic.pdf");
});
it("cancel terminates TUS and blocks a late success callback", async () => {
  await selectFile();
  await act(async () =>
    [...host.querySelectorAll("button")].find((b) => b.textContent === "Cancel")!.click(),
  );
  expect(host.textContent).not.toContain("synthetic.pdf");
  expect(mock.abort).toHaveBeenCalledWith(true);
  expect(mock.action.mock.calls.some((c) => c[2].operation === "cancel")).toBe(true);
  await act(async () =>
    mock.options!.onSuccess!({
      lastResponse: {
        getStatus: () => 204,
        getHeader: () => undefined,
        getBody: () => "",
        getUnderlyingObject: () => null,
      },
    }),
  );
  expect(mock.action.mock.calls.some((c) => c[2].operation === "complete")).toBe(false);
});

it("cancels a grant that arrives after Cancel without starting the upload", async () => {
  let release!: (value: Record<string, unknown>) => void;
  const delayed = new Promise<Record<string, unknown>>((resolve) => {
    release = resolve;
  });
  await selectFile(delayed);
  await act(async () =>
    [...host.querySelectorAll("button")].find((b) => b.textContent === "Cancel")!.click(),
  );
  await act(async () =>
    release({
      kind: "UPLOAD",
      versionId: "late-grant",
      token: "synthetic",
      path: "synthetic",
      bucket: "artwork",
      tusEndpoint: "https://storage.example.invalid/tus",
    }),
  );
  expect(mock.start).not.toHaveBeenCalled();
  expect(
    mock.action.mock.calls.some(
      (c) => c[2].operation === "cancel" && c[2].versionId === "late-grant",
    ),
  ).toBe(true);
  expect(mock.action.mock.calls.some((c) => c[2].operation === "complete")).toBe(false);
});

it.each(["en", "zh-TW"] as const)(
  "shows configuration notice and disables file upload in %s",
  async (locale) => {
    await act(async () =>
      root.render(
        createElement(ArtworkPanel, {
          view: {
            projectId: "order",
            reference: "SYN-001",
            stage: "APPROVED",
            clientName: "Synthetic",
            template: printTemplate,
            values: {},
            versions: [],
            canWrite: true,
            canRemove: true,
          },
          locale,
          maxBytes: 50 * 1048576,
          storageConfigured: false,
        }),
      ),
    );
    expect(host.textContent).toContain(
      locale === "en" ? "File storage is not configured yet." : "檔案儲存尚未設定",
    );
    expect(host.querySelector<HTMLInputElement>("input[type=file]")!.disabled).toBe(true);
  },
);

it("sends the chosen small PDF by signed PUT and finalizes only after success", async () => {
  const open = vi.fn(),
    send = vi.fn();
  const req = {
    open,
    send,
    upload: {},
    abort: vi.fn(),
    setRequestHeader: vi.fn(),
    status: 200,
    onload: null as (() => void) | null,
  };
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      constructor() {
        return req;
      }
    },
  );
  try {
    await selectFile(
      Promise.resolve({
        kind: "UPLOAD",
        versionId: "small",
        url: "https://example.invalid/upload",
      }),
      604,
    );
    expect(open).toHaveBeenCalledWith("PUT", "https://example.invalid/upload");
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ name: "synthetic.pdf", size: 604 }),
    );
    expect(mock.action.mock.calls.some((c) => c[2].operation === "complete")).toBe(false);
    await act(async () => req.onload!());
    expect(host.textContent).not.toContain("synthetic.pdf");
    expect(
      mock.action.mock.calls.some(
        (c) => c[2].operation === "complete" && c[2].versionId === "small",
      ),
    ).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

async function removalPanel(locale: "en" | "zh-TW", retry = false, canRemove = true) {
  const version = {
    id: "proof",
    versionNumber: 2,
    fileName: "proof.pdf",
    mimeType: "application/pdf",
    sizeBytes: 613,
    externalUrl: null,
    objectPath: "synthetic/proof.pdf",
    uploadedBy: "Owner",
    createdAt: "2026-12-01T00:00:00Z",
    approved: false,
    approvedBy: null,
    approvedAt: null,
    removalRequestedAt: retry ? "2026-12-02T00:00:00Z" : null,
    removedAt: null,
  };
  await act(async () =>
    root.render(
      createElement(ArtworkPanel, {
        locale,
        maxBytes: 50 * 1048576,
        view: {
          projectId: "order",
          reference: "SYN-001",
          stage: "APPROVED",
          clientName: "Synthetic",
          template: printTemplate,
          values: {},
          versions: [
            {
              ...version,
              id: "approved",
              versionNumber: 3,
              fileName: "approved.pdf",
              approved: true,
              removalRequestedAt: null,
            },
            version,
          ],
          canWrite: true,
          canRemove,
        },
      }),
    ),
  );
  return [...host.querySelectorAll("li button")].filter(
    (button) => button.textContent === (locale === "en" ? "Remove file" : "移除檔案"),
  ) as HTMLButtonElement[];
}
it.each(["en", "zh-TW"] as const)(
  "confirms only the selected artwork removal in %s, initially focusing Cancel",
  async (locale) => {
    const buttons = await removalPanel(locale);
    expect(buttons).toHaveLength(1);
    const open = async () => {
      await act(() => buttons[0]!.click());
      const dialog = host.querySelector("dialog")!;
      expect(dialog.open).toBe(true);
      expect(dialog.querySelector("h2")!.textContent).toBe(
        locale === "en" ? "Remove this file?" : "移除這個檔案？",
      );
      expect(dialog.querySelector("strong")!.textContent).toBe("v2 · proof.pdf");
      expect(dialog.querySelector("p")!.textContent).toBe(
        locale === "en"
          ? "The file will be deleted and cannot be restored. The version stays in the list, marked as removed."
          : "檔案會被刪除，無法復原。這個版本會保留在清單中，標示為已移除。",
      );
      const [confirm, cancel] = dialog.querySelectorAll("button");
      expect(confirm!.textContent).toBe(buttons[0]!.textContent);
      expect(confirm!.className).toContain("danger");
      expect(cancel!.textContent).toBe(locale === "en" ? "Cancel" : "取消");
      expect(cancel!.className).toContain("secondary");
      expect(document.activeElement).toBe(cancel);
      expect(mock.action).not.toHaveBeenCalled();
      return { confirm: confirm!, cancel: cancel! };
    };
    const first = await open();
    await act(() => first.cancel.click());
    expect(host.querySelector("dialog")).toBeNull();
    await open();
    const escape = () =>
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
      });
    await escape();
    expect(host.querySelector("dialog")).toBeNull();
    const { confirm, cancel } = await open();
    let finish!: () => void;
    mock.action.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ kind: "SAVED" });
      }),
    );
    await act(() => confirm.click());
    expect(confirm.disabled).toBe(true);
    expect(cancel.disabled).toBe(true);
    await escape();
    expect(host.querySelector("dialog")!.open).toBe(true);
    await act(() => confirm.click());
    expect(mock.action).toHaveBeenCalledExactlyOnceWith(
      locale,
      "SYN-001",
      expect.objectContaining({ operation: "remove", versionId: "proof" }),
    );
    await act(async () => finish());
    expect(host.querySelector("dialog")).toBeNull();
  },
);
it("retries an already requested removal without another prompt", async () => {
  mock.action.mockResolvedValueOnce({ kind: "SAVED" });
  const [retry] = await removalPanel("en", true);
  await act(async () => retry!.click());
  expect(host.querySelector("dialog")).toBeNull();
  expect(mock.action).toHaveBeenCalledExactlyOnceWith(
    "en",
    "SYN-001",
    expect.objectContaining({ operation: "remove", versionId: "proof" }),
  );
});
it("offers no removal without permission", async () => {
  expect(await removalPanel("en", false, false)).toHaveLength(0);
});

it("keeps the required withdrawal reason and failure inside the approval dialog", async () => {
  await removalPanel("en");
  const opener = [...host.querySelectorAll("li button")].find(
    (button) => button.textContent === "Remove approval",
  ) as HTMLButtonElement;
  await act(() => opener.click());
  const dialog = host.querySelector("dialog")!;
  const reason = dialog.querySelector("textarea")!;
  expect(reason.required).toBe(true);
  expect(reason.maxLength).toBe(1000);
  expect(reason.checkValidity()).toBe(false);
  const [confirm, back] = dialog.querySelectorAll("button");
  reason.value = "Replace the artwork";
  let finish!: () => void;
  mock.action.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve({ kind: "UNAVAILABLE" });
    }),
  );
  await act(() => confirm!.click());
  expect(confirm!.disabled).toBe(true);
  expect(back!.disabled).toBe(true);
  expect(mock.action).toHaveBeenCalledWith(
    "en",
    "SYN-001",
    expect.objectContaining({
      operation: "unapprove",
      versionId: "approved",
      reason: reason.value,
    }),
  );
  await act(async () => finish());
  expect(dialog.querySelector('[role="alert"]')?.textContent).toBe(
    "Could not complete. Try again.",
  );
  expect(reason.value).toBe("Replace the artwork");
  expect(confirm!.disabled).toBe(false);
  expect(back!.disabled).toBe(false);
});
