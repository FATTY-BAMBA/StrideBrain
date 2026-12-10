import {
  CompanyCreateError,
  companyRefusal,
  type CompanyRefusal,
} from "../../src/modules/organizations/domain/company-refusal.ts";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { CompanyProvisioningPort } from "../../src/repositories/ports/company-provisioning.ts";
import type {
  CompanyInput,
  CompanyStarter,
} from "../../src/modules/organizations/domain/company-input.ts";
const root = fileURLToPath(new URL("../../", import.meta.url));
function privateFile(path: string) {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  }
  const rel = relative(root, realpathSync(path));
  if (
    !st.isFile() ||
    st.isSymbolicLink() ||
    (st.mode & 0o777) !== 0o600 ||
    st.uid !== process.getuid?.() ||
    (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
  )
    throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  return path;
}
/** libpq reads the actual files; this check only refuses unsafe service options. */
export function companyConnection(env: Record<string, string | undefined> = process.env) {
  if (env.STRIDEBRAIN_DATA_MODE !== "TENANT_PRIVATE" || env.GITHUB_ACTIONS === "true")
    throw new CompanyCreateError("REFUSED_MODE");
  const service = env.PGSERVICE ?? "stridebrain-prod-operator";
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(service)) throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  const serviceFile = privateFile(env.PGSERVICEFILE ?? join(homedir(), ".pg_service.conf"));
  const passFile = privateFile(env.PGPASSFILE ?? join(homedir(), ".pgpass"));
  let source: string;
  try {
    source = readFileSync(serviceFile, "utf8");
  } catch {
    throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  }
  if (source.length > 65536) throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  let active = false,
    found = 0;
  const settings: Record<string, string> = {};
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const header = /^\[([^\]]+)\]$/.exec(line);
    if (header) {
      active = header[1] === service;
      if (active) found++;
      continue;
    }
    if (!active) continue;
    const pair = /^([a-z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (
      !pair ||
      !["host", "port", "dbname", "user", "sslmode", "sslrootcert", "connect_timeout"].includes(
        pair[1]!,
      ) ||
      Object.hasOwn(settings, pair[1]!)
    )
      throw new CompanyCreateError("REFUSED_SERVICE_FILE");
    settings[pair[1]!] = pair[2]!;
  }
  if (
    found !== 1 ||
    !/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(settings.host ?? "") ||
    !/^[a-zA-Z0-9_-]+$/.test(settings.dbname ?? "") ||
    !/^stridebrain_operator(?:\.[a-z0-9]+)?$/.test(settings.user ?? "") ||
    (settings.port && !/^[0-9]{1,5}$/.test(settings.port))
  )
    throw new CompanyCreateError("REFUSED_SERVICE_FILE");
  try {
    if (
      settings.sslmode !== "verify-full" ||
      !settings.sslrootcert ||
      !isAbsolute(settings.sslrootcert) ||
      !readFileSync(settings.sslrootcert, "utf8").includes("-----BEGIN CERTIFICATE-----")
    )
      throw Error();
  } catch {
    throw new CompanyCreateError("REFUSED_TLS");
  }
  return {
    service,
    // Do not forward PGPASSWORD, PGOPTIONS, connection overrides, mail/model/telemetry secrets.
    env: {
      PATH: env.PATH ?? process.env.PATH,
      NODE_ENV: "production" as const,
      PGSERVICEFILE: serviceFile,
      PGPASSFILE: passFile,
      PGCONNECT_TIMEOUT: "10",
      PGAPPNAME: "stridebrain-company-create",
      LC_ALL: "C",
      PSQL_HISTORY: "/dev/null",
    },
  };
}
export function provisioningPayload(input: CompanyInput, starter: CompanyStarter) {
  const identified = <T extends { key: string }>(rows: readonly T[]) =>
    rows.map((r) => ({ ...r, id: randomUUID() }));
  const jobTypes = identified(starter.lists.jobTypes),
    categories = identified(starter.lists.workCategories);
  return {
    ...input,
    organizationId: randomUUID(),
    personId: randomUUID(),
    membershipId: randomUUID(),
    auditId: randomUUID(),
    requestId: randomUUID(),
    template: starter.template,
    jobTypes,
    quoteUnits: identified(starter.lists.quoteUnits),
    clientTypes: identified(starter.lists.clientTypes),
    workCategories: categories.map((c) => ({
      ...c,
      pricedUnderId: c.pricedUnderKey
        ? categories.find((p) => p.key === c.pricedUnderKey)!.id
        : null,
    })),
    jobTypeRelations: starter.lists.jobTypeRelations.map(([from, to]) => ({
      id: randomUUID(),
      fromTypeId: jobTypes.find((j) => j.key === from)!.id,
      toTypeId: jobTypes.find((j) => j.key === to)!.id,
    })),
  };
}
export function provisioningScript(payload: ReturnType<typeof provisioningPayload>) {
  // Hex-only psql bind input cannot introduce meta-commands, quoting or shell substitutions.
  const parameter = Buffer.from(JSON.stringify(payload), "utf8").toString("hex");
  return `\\set ON_ERROR_STOP on\n\\set ECHO none\n\\set VERBOSITY sqlstate\nBEGIN;\nSET LOCAL statement_timeout='15s';\nSET LOCAL lock_timeout='5s';\nSET LOCAL search_path=public,pg_catalog;\n${readFileSync(new URL("./company-preflight.sql", import.meta.url), "utf8")}\n${readFileSync(new URL("./company-create.sql", import.meta.url), "utf8")}\n\\bind '${parameter}'\n\\g\nCOMMIT;\n`;
}
export class LibpqCompanyProvisioning implements CompanyProvisioningPort {
  private readonly env: Record<string, string | undefined>;
  constructor(env: Record<string, string | undefined> = process.env) {
    this.env = env;
  }
  async create(input: CompanyInput, starter: CompanyStarter): Promise<CompanyRefusal | null> {
    try {
      const connection = companyConnection(this.env);
      const sql = provisioningScript(provisioningPayload(input, starter));
      return await new Promise<CompanyRefusal | null>((resolve) => {
        const child = spawn(
          "psql",
          [
            "--no-psqlrc",
            "--no-password",
            "--quiet",
            "--tuples-only",
            "--no-align",
            `--dbname=service=${connection.service}`,
          ],
          {
            env: connection.env,
            stdio: ["pipe", "pipe", "pipe"],
            timeout: 30000,
            killSignal: "SIGKILL",
          },
        );
        let output = "",
          diagnostics = "",
          size = 0;
        child.stdout.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 4096) child.kill("SIGKILL");
          else output += chunk.toString();
        });
        // Never forward psql diagnostics: duplicate/constraint errors may contain input values.
        child.stderr.on("data", (chunk: Buffer) => {
          if (diagnostics.length < 4096)
            diagnostics += chunk.toString().slice(0, 4096 - diagnostics.length);
        });
        child.stdin.on("error", () => {});
        child.on("error", () => resolve("REFUSED_CONNECTION"));
        child.on("close", (code, signal) =>
          resolve(psqlCompanyResult(code, signal, output, diagnostics)),
        );
        child.stdin.end(sql);
      });
    } catch (error) {
      return companyRefusal(error);
    }
  }
}

/** Parse only fixed SQLSTATE tokens, never SQL/error text or arbitrary stdout. */
export function psqlCompanyResult(
  code: number | null,
  signal: string | null,
  output: string,
  diagnostics: string,
): CompanyRefusal | null {
  if (signal === "SIGKILL") return "REFUSED_TIMEOUT";
  const states = diagnostics
    .split(/\r?\n/)
    .flatMap((line) => /^ERROR:\s+([A-Z0-9]{5})\s*$/.exec(line)?.[1] ?? []);
  if (states.includes("P1051")) return "REFUSED_TARGET";
  if (states.includes("57014") || states.includes("55P03")) return "REFUSED_TIMEOUT";
  if (code === 2) return "REFUSED_CONNECTION";
  if (code === 0 && output.trim() === "COMPANY_CREATED") return null;
  if (code === 0 && output.trim() === "REFUSED_BUSINESS_KEY_TAKEN")
    return "REFUSED_BUSINESS_KEY_TAKEN";
  return "REFUSED_UNKNOWN";
}
