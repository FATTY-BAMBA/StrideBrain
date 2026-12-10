import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { afterAll, beforeAll, it, expect, vi } from "vitest";
import { chromium, type Browser } from "playwright";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "../assistant/database-fixture";
import { getPrismaClient } from "../database/owner-prisma";
import { DemoSessionService } from "@/modules/runtime-context/demo-session-service";
import {
  PrismaDemoSessionRepository,
  type PrismaDemoSessionDatabase,
} from "@/repositories/prisma/prisma-demo-session-repository";
let server: ChildProcess | undefined,
  browser: Browser | undefined,
  db: Awaited<ReturnType<typeof assistantDatabase>>,
  origin: string;
let ownerCookie: string,
  viewerCookie: string,
  output = "";
const directory = "foundry/tasks/SB-101/screenshots",
  secret = randomBytes(32).toString("base64url");
beforeAll(async () => {
  db = await assistantDatabase();
  const sessions = new DemoSessionService(
    new PrismaDemoSessionRepository(getPrismaClient() as unknown as PrismaDemoSessionDatabase),
    secret,
  );
  ownerCookie = (await sessions.issueForMembership("membership_chengguang_owner", {
    locale: "zh-TW",
    ttlSeconds: 3600,
  }))!.setCookie.split(";")[0]!;
  await db.sql.query(
    `INSERT INTO "Person" (id,"organizationId","businessKey","nameEn","nameZhTw","updatedAt") VALUES ('artwork_viewer_person','org_chengguang','artwork-viewer','Synthetic Viewer','合成檢視者',now()); INSERT INTO "Membership" (id,"organizationId","personId",role,"updatedAt") VALUES ('artwork_viewer','org_chengguang','artwork_viewer_person','VIEWER',now()); INSERT INTO "ProjectAssignment" (id,"organizationId","projectId","membershipId","canReadActuals","canCreateAction") VALUES ('artwork_viewer_assignment','org_chengguang','prj_chengguang_1','artwork_viewer',false,false)`,
  );
  viewerCookie = (await sessions.issueForMembership("artwork_viewer", {
    locale: "en",
    ttlSeconds: 3600,
  }))!.setCookie.split(";")[0]!;
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const address = socket.address();
  if (!address || typeof address === "string") throw Error("PORT_REQUIRED");
  await new Promise<void>((r) => socket.close(() => r()));
  origin = `http://localhost:${address.port}`;
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(address.port),
    ],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        DATABASE_URL: process.env.DATABASE_URL,
        STRIDEBRAIN_IDENTITY_DATABASE_URL: process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL,
        STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC",
        NEXT_PUBLIC_STRIDEBRAIN_ENV: "preview",
        STRIDEBRAIN_AI_ENABLED: "false",
        STRIDEBRAIN_AI_PAID_TIER_CONFIRMED: "false",
        STRIDEBRAIN_APP_ORIGIN: origin,
        STRIDEBRAIN_DEMO_SESSION_SECRET: secret,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error(output)), 60000);
    const read = (chunk: Buffer) => {
      output = (output + chunk.toString()).slice(-6000);
      if (output.includes("Ready in")) {
        clearTimeout(timeout);
        resolve();
      }
    };
    server!.stdout!.on("data", read);
    server!.stderr!.on("data", read);
    server!.once("exit", () => {
      clearTimeout(timeout);
      reject(Error(output));
    });
  });
  browser = await chromium.launch({ headless: true });
  await mkdir(directory, { recursive: true });
}, 90000);
afterAll(async () => {
  await browser?.close();
  if (server && !server.killed) {
    server.kill("SIGTERM");
    await once(server, "exit").catch(() => undefined);
  }
  await db?.close();
});
it("synthetic order, modal, phone ticket and A4", async () => {
  const context = await browser!.newContext({ viewport: { width: 1280, height: 900 } });
  const cookie = (value: string) => ({
    name: value.slice(0, value.indexOf("=")),
    value: value.slice(value.indexOf("=") + 1),
    domain: "localhost",
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "Lax" as const,
  });
  await context.addCookies([cookie(ownerCookie)]);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${origin}/zh-TW/projects/CG-ORDER-001`);
  await page.getByRole("heading", { name: "稿件版本", exact: true }).waitFor();
  expect(await page.getByRole("status").filter({ hasText: "檔案儲存尚未設定" }).count()).toBe(1);
  expect(await page.locator("input[type=file]").isDisabled()).toBe(true);
  await page.screenshot({ path: `${directory}/order-storage-unconfigured-zh.png`, fullPage: true });
  await page.goto(`${origin}/en/projects/CG-ORDER-001`);
  await page.getByRole("heading", { name: "Artwork versions", exact: true }).waitFor();
  expect(
    await page
      .getByRole("status")
      .filter({ hasText: "File storage is not configured yet." })
      .count(),
  ).toBe(1);
  expect(await page.locator("input[type=file]").isDisabled()).toBe(true);
  await page.screenshot({ path: `${directory}/order-storage-unconfigured-en.png`, fullPage: true });
  await page.goto(`${origin}/zh-TW/projects/CG-ORDER-001`);
  await page.getByRole("button", { name: "取消確認", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  expect(await page.getByRole("dialog").count()).toBe(0);
  expect(
    await page
      .getByRole("button", { name: "取消確認", exact: true })
      .evaluate((e) => e === document.activeElement),
  ).toBe(true);
  await page.goto(`${origin}/zh-TW/projects/CG-ORDER-001/ticket`);
  await page.getByRole("heading", { name: /生產票券/ }).waitFor();
  expect(await page.locator("main").innerText()).not.toMatch(/NT\$|營業稅|利潤/);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `${directory}/ticket-zh-tablet.png`,
    fullPage: true,
    caret: "initial",
  });
  await page.pdf({
    path: `${directory}/ticket-a4.pdf`,
    preferCSSPageSize: true,
    printBackground: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/en/projects/CG-ORDER-001/ticket`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `${directory}/ticket-en-390.png`,
    fullPage: true,
    caret: "initial",
  });
  await page.goto(`${origin}/zh-TW/projects/CG-ORDER-002/ticket`);
  await page.screenshot({
    path: `${directory}/ticket-blocked-390.png`,
    fullPage: true,
    caret: "initial",
  });
  await context.clearCookies();
  await context.addCookies([cookie(viewerCookie)]);
  await page.goto(`${origin}/en/projects/CG-ORDER-001/ticket`);
  await page.getByRole("heading", { name: /Production ticket/ }).waitFor();
  expect(await page.getByRole("button", { name: "View / download" }).count()).toBe(1);
  await page.screenshot({
    path: `${directory}/ticket-viewer-390.png`,
    fullPage: true,
    caret: "initial",
  });
  await page.goto(`${origin}/en/projects/CG-ORDER-001`);
  expect(await page.locator("input[type=file]").count()).toBe(0);
  expect(await page.getByRole("button", { name: "Remove approval" }).count()).toBe(0);
  expect(errors).toEqual([]);
  await context.close();
}, 180000);
