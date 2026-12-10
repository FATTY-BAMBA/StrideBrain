import { COMPANY_REFUSALS } from "@/modules/organizations/domain/company-refusal";
import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { PassThrough } from "node:stream";
import type { ReadStream, WriteStream } from "node:tty";
import { runCompanyCreate } from "../../scripts/production/company-create";
import { privatePrompt } from "../../scripts/production/company-prompt";
import {
  companyConnection,
  provisioningPayload,
  provisioningScript,
  psqlCompanyResult,
} from "../../scripts/production/company-database";
import { companyInput, companyStarter } from "@/modules/organizations/domain/company-input";
const email = "private-owner@example.invalid";
const input = {
  nameEn: "Synthetic company",
  nameZhTw: "合成公司",
  businessKey: "synthetic-co",
  templateKey: "industrial-print",
  ownerName: "Synthetic owner",
  ownerEmail: email,
};
afterEach(() => vi.restoreAllMocks());
it("creates only after confirmation, never echoes email or exception data to output/logs/reporting", async () => {
  const logs = vi.spyOn(console, "log").mockImplementation(() => {}),
    errors = vi.spyOn(console, "error").mockImplementation(() => {}),
    network = vi.spyOn(globalThis, "fetch");
  for (const mode of ["success", "cancel", "failure"]) {
    const replies = [
      input.nameZhTw,
      input.nameEn,
      input.businessKey,
      input.templateKey,
      input.ownerName,
      email,
      email,
      mode === "cancel" ? "no" : "CREATE",
    ];
    const output: string[] = [];
    const create = vi.fn(async () => {
      expect(replies).toHaveLength(0);
      if (mode === "failure") throw Error(email);
      return null;
    });
    const ok = await runCompanyCreate(
      {
        ask: async (label) => {
          output.push(label);
          return replies.shift()!;
        },
        write: (s) => output.push(s),
      },
      { create },
    );
    expect(ok).toBe(mode === "success");
    expect(create).toHaveBeenCalledTimes(mode === "cancel" ? 0 : 1);
    expect(output.join("")).not.toContain(email);
    expect(output.join("")).toContain(
      mode === "success"
        ? "COMPANY_CREATED"
        : mode === "cancel"
          ? "COMPANY_CREATE_CANCELLED"
          : "REFUSED_UNKNOWN",
    );
  }
  expect(logs).not.toHaveBeenCalled();
  expect(errors).not.toHaveBeenCalled();
  expect(network).not.toHaveBeenCalled();
});
it("does not echo typed or pasted input and restores raw mode on accept/cancel", async () => {
  for (const cancel of [false, true]) {
    const stream = new PassThrough() as unknown as ReadStream;
    Object.assign(stream, {
      isTTY: true,
      isRaw: false,
      setRawMode: vi.fn((value: boolean) => {
        stream.isRaw = value;
        return stream;
      }),
    });
    const writes: string[] = [];
    const output = { isTTY: true, write: (s: string) => writes.push(s) } as unknown as WriteStream;
    const answer = privatePrompt(stream, output, "Owner email (hidden): ");
    const result = answer.catch(() => null);
    stream.emit("data", email + (cancel ? "\u0003" : "\r"));
    expect(await result).toBe(cancel ? null : email);
    expect(writes.join("")).not.toContain(email);
    expect(stream.isRaw).toBe(false);
  }
});
it("bounds and validates input; sends private values only as a hex bind over stdin", () => {
  expect(companyInput(input)?.ownerEmail).toBe(email);
  for (const patch of [
    { ownerEmail: "invalid" },
    { templateKey: "unknown" },
    { businessKey: "x; DROP" },
    { ownerName: "x\n" },
    { nameEn: "x".repeat(161) },
  ])
    expect(companyInput({ ...input, ...patch })).toBeNull();
  const sql = provisioningScript(provisioningPayload(input, companyStarter(input.templateKey)!));
  expect(sql).not.toContain(email);
  expect(sql).toMatch(/\\bind '[a-f0-9]+'/);
  expect(sql).toContain("COMMIT;");
});
it("requires private external service/password files and verify-full; drops connection/telemetry overrides", () => {
  const dir = mkdtempSync(join(tmpdir(), "sb105-service-")),
    service = join(dir, "service"),
    pass = join(dir, "pass"),
    ca = join(dir, "ca.pem");
  const env = {
    STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE",
    PGSERVICE: "synthetic",
    PGSERVICEFILE: service,
    PGPASSFILE: pass,
    PGPASSWORD: email,
    PGOPTIONS: "-c log_statement=all",
    STRIDEBRAIN_SENTRY_DSN: email,
  };
  const config = `[synthetic]\nhost=127.0.0.1\nport=5432\ndbname=synthetic\nuser=stridebrain_operator\nsslmode=verify-full\nsslrootcert=${ca}\n`;
  try {
    writeFileSync(ca, "-----BEGIN CERTIFICATE-----\nsynthetic\n");
    writeFileSync(service, config, { mode: 0o600 });
    writeFileSync(pass, "synthetic", { mode: 0o600 });
    expect(companyConnection(env).env).not.toHaveProperty("PGPASSWORD");
    expect(companyConnection(env).env).not.toHaveProperty("PGOPTIONS");
    expect(companyConnection(env).env).not.toHaveProperty("STRIDEBRAIN_SENTRY_DSN");
    expect(() => companyConnection({ ...env, STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC" })).toThrow(
      "REFUSED_MODE",
    );
    expect(() => companyConnection({ ...env, GITHUB_ACTIONS: "true" })).toThrow();
    chmodSync(pass, 0o644);
    expect(() => companyConnection(env)).toThrow();
    chmodSync(pass, 0o600);
    for (const bad of [
      config.replace("verify-full", "require"),
      config + "password=secret\n",
      config + "options=-c role=postgres\n",
      config + "[synthetic]\n",
    ]) {
      writeFileSync(service, bad);
      expect(() => companyConnection(env)).toThrow();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("the actual Node 24 command starts and refuses synthetic mode without diagnostics", () => {
  const result = spawnSync(process.execPath, ["scripts/production/company-create.ts"], {
    env: { ...process.env, STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC" },
    encoding: "utf8",
    timeout: 10000,
  });
  expect(result.status).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).toBe("REFUSED_MODE\n");
});

it("rejects repository-local credentials even in a directory whose name starts with two dots", () => {
  const dir = mkdtempSync(join(process.cwd(), "..sb105-private-"));
  const file = join(dir, "service");
  try {
    writeFileSync(file, "synthetic", { mode: 0o600 });
    expect(() =>
      companyConnection({ STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE", PGSERVICEFILE: file }),
    ).toThrow("REFUSED_SERVICE_FILE");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("requires matching hidden email entries before confirming or writing", async () => {
  const create = vi.fn(async () => null),
    writes: string[] = [],
    prompts: { label: string; hidden?: boolean }[] = [];
  const values = [
    input.nameZhTw,
    input.nameEn,
    input.businessKey,
    input.templateKey,
    input.ownerName,
    email,
    "typo@example.invalid",
  ];
  expect(
    await runCompanyCreate(
      {
        ask: async (label, hidden) => {
          prompts.push({ label, hidden: hidden ?? false });
          return values.shift()!;
        },
        write: (s) => writes.push(s),
      },
      { create },
    ),
  ).toBe(false);
  expect(create).not.toHaveBeenCalled();
  expect(prompts.slice(-2).every((p) => p.hidden === true)).toBe(true);
  expect(prompts.slice(0, -2).every((p) => !p.hidden)).toBe(true);
  expect(writes).toEqual(["REFUSED_INPUT\n"]);
});
it("every refusal prints only its closed reason code, never private diagnostics", async () => {
  for (const reason of COMPANY_REFUSALS) {
    const values = [
      input.nameZhTw,
      input.nameEn,
      input.businessKey,
      input.templateKey,
      input.ownerName,
      email,
      email,
      "CREATE",
    ];
    const writes: string[] = [];
    await runCompanyCreate(
      { ask: async () => values.shift()!, write: (s) => writes.push(s) },
      { create: async () => reason },
    );
    expect(writes.at(-1)).toBe(reason + "\n");
    expect(writes.join("")).not.toContain(email);
  }
  expect(psqlCompanyResult(3, null, "", "ERROR:  P1051\n")).toBe("REFUSED_TARGET");
  for (const state of ["57014", "55P03"])
    expect(psqlCompanyResult(3, null, "", `ERROR:  ${state}\n`)).toBe("REFUSED_TIMEOUT");
  expect(psqlCompanyResult(null, "SIGKILL", "", email)).toBe("REFUSED_TIMEOUT");
  expect(psqlCompanyResult(2, null, "", email)).toBe("REFUSED_CONNECTION");
  expect(psqlCompanyResult(3, null, "", `ERROR: ${email} P1051`)).toBe("REFUSED_UNKNOWN");
  expect(psqlCompanyResult(0, null, "REFUSED_BUSINESS_KEY_TAKEN\n", email)).toBe(
    "REFUSED_BUSINESS_KEY_TAKEN",
  );
});
it("echoes Chinese names, keys and confirmation while keeping email input invisible", async () => {
  for (const [value, hidden] of [
    ["峰岳公司", false],
    ["industrial-print", false],
    ["CREATE", false],
    [email, true],
  ] as const) {
    const stream = new PassThrough() as unknown as ReadStream;
    Object.assign(stream, {
      isTTY: true,
      isRaw: false,
      setRawMode: (v: boolean) => {
        stream.isRaw = v;
        return stream;
      },
    });
    const writes: string[] = [];
    const out = { isTTY: true, write: (s: string) => writes.push(s) } as unknown as WriteStream;
    const result = privatePrompt(stream, out, "Field: ", 254, hidden);
    stream.emit("data", value + "x\u007f\r");
    expect(await result).toBe(value);
    expect(writes.join("").includes(value)).toBe(!hidden);
    expect(stream.isRaw).toBe(false);
  }
});
