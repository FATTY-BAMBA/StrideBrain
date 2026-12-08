import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { createServer, type Socket } from "node:net";
import { TLSSocket, createSecureContext } from "node:tls";
import { Client } from "pg";
import { databaseConnection } from "@/lib/env/database-tls";
import { checkedMigrationUrl } from "@/lib/env/migration-tls";
let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), "sb100-cert-"));
  for (const name of ["server", "wrong"])
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-keyout",
        join(folder, `${name}.key`),
        "-out",
        join(folder, `${name}.pem`),
        "-days",
        "1",
        "-subj",
        "/CN=synthetic-test",
        "-addext",
        "subjectAltName=IP:127.0.0.1",
      ],
      { stdio: "ignore" },
    );
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));
async function endpoint(work: (url: string, reached: () => number) => Promise<void>) {
  let secure = 0;
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => undefined);
    socket.once("data", () => {
      socket.write("S");
      const tls = new TLSSocket(socket, {
        isServer: true,
        secureContext: createSecureContext({
          key: readFileSync(join(folder, "server.key")),
          cert: readFileSync(join(folder, "server.pem")),
        }),
      });
      tls.on("error", () => undefined);
      tls.on("secure", () => secure++);
      tls.on("data", () => {
        const message = Buffer.from("SFATAL\0C28000\0MTEST_AUTH_REACHED\0\0");
        const header = Buffer.alloc(5);
        header[0] = 69;
        header.writeInt32BE(message.length + 4, 1);
        tls.end(Buffer.concat([header, message]));
      });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error();
  try {
    await work(
      `postgresql://synthetic:synthetic@127.0.0.1:${address.port}/synthetic`,
      () => secure,
    );
  } finally {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
it("pg verifies the CA and hostname; test-site URL is unchanged", async () => {
  const ca = readFileSync(join(folder, "server.pem"), "utf8");
  const wrong = readFileSync(join(folder, "wrong.pem"), "utf8");
  await endpoint(async (url, reached) => {
    expect(databaseConnection(url, {})).toEqual({ connectionString: url });
    for (const [candidate, certificate, valid] of [
      [url, ca, true],
      [url, wrong, false],
      [url.replace("127.0.0.1", "localhost"), ca, false],
    ] as const) {
      const before = reached();
      const db = new Client({
        ...databaseConnection(candidate, {
          NEXT_PUBLIC_STRIDEBRAIN_ENV: "production",
          STRIDEBRAIN_DATABASE_CA: certificate,
        }),
        connectionTimeoutMillis: 3000,
      });
      try {
        await expect(db.connect()).rejects.toThrow(
          valid ? "TEST_AUTH_REACHED" : /certificate|self-signed|Hostname|IP|altname/i,
        );
        expect(reached() > before).toBe(valid);
      } finally {
        await db.end();
      }
    }
  });
});
it("Prisma migration TLS reaches auth only with the matching CA; config refuses weaker settings", async () => {
  const ca = readFileSync(join(folder, "server.pem"), "utf8");
  await endpoint(async (source, reached) => {
    for (const good of [false, true]) {
      const caFile = join(folder, good ? "server.pem" : "wrong.pem");
      const env = {
        ...process.env,
        NEXT_PUBLIC_STRIDEBRAIN_ENV: "production",
        STRIDEBRAIN_DATABASE_CA: readFileSync(caFile, "utf8"),
      };
      const url = new URL(source);
      url.searchParams.set("sslmode", "require");
      url.searchParams.set("sslaccept", "strict");
      url.searchParams.set("sslcert", caFile);
      expect(checkedMigrationUrl(url.toString(), env)).toBe(url.toString());
      const before = reached();
      const code = await new Promise<number | null>((resolve) => {
        const child = spawn(
          "npx",
          [
            "--offline",
            "--yes",
            "prisma@7.10.1",
            "migrate",
            "deploy",
            "--config",
            "prisma.config.ts",
          ],
          { env: { ...env, DATABASE_URL: url.toString() }, stdio: "ignore", timeout: 30000 },
        );
        child.on("exit", resolve);
      });
      expect(code).not.toBe(0);
      expect(reached() > before).toBe(good);
    }
    expect(() =>
      checkedMigrationUrl(source, {
        ...process.env,
        NEXT_PUBLIC_STRIDEBRAIN_ENV: "production",
        STRIDEBRAIN_DATABASE_CA: ca,
      }),
    ).toThrow("MIGRATION_VERIFIED_TLS_REQUIRED");
  });
}, 70000);
