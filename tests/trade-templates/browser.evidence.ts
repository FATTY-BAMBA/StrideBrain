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
  staffCookie: string,
  output = "";
const directory = "foundry/tasks/SB-098/screenshots",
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
  staffCookie = (await sessions.issueForMembership("membership_chengguang_staff", {
    locale: "zh-TW",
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
it("owner print intake, renamed screens, frozen labels, staff read-only, keyboard and 390px", async () => {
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
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log("BROWSER_CONSOLE", m.type(), m.text());
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(`${origin}/zh-TW/settings/template`);
  await page.getByRole("heading", { name: "範本", exact: true }).waitFor();
  const date = page.getByRole("group", { name: "交貨日期", exact: true });
  await date.getByLabel("隱藏", { exact: true }).check();
  expect(await date.getByLabel("必填", { exact: true }).isChecked()).toBe(true);
  expect(await date.getByLabel("必填", { exact: true }).isDisabled()).toBe(true);
  await page.getByRole("button", { name: "儲存範本", exact: true }).click();
  await page.getByRole("status").filter({ hasText: "範本已儲存" }).waitFor();
  await page.reload();
  expect(await date.getByLabel("必填", { exact: true }).isChecked()).toBe(true);
  await date.getByLabel("隱藏", { exact: true }).uncheck();
  expect(await date.getByLabel("必填", { exact: true }).isChecked()).toBe(true);
  expect(await date.getByLabel("必填", { exact: true }).isEnabled()).toBe(true);
  await page
    .getByRole("group", { name: "紙材", exact: true })
    .getByLabel("繁體中文名稱", { exact: true })
    .fill("材質");
  await page
    .getByRole("group", { name: "印製中", exact: true })
    .getByLabel("繁體中文名稱", { exact: true })
    .fill("生產中");
  await page.getByRole("button", { name: "儲存範本", exact: true }).click();
  await page.getByRole("status").filter({ hasText: "範本已儲存" }).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `${directory}/settings-owner.png`,
    fullPage: true,
    caret: "initial",
  });
  await page.goto(`${origin}/zh-TW/projects/new`);
  await page.getByRole("heading", { name: "新增訂單", exact: true }).waitFor();
  expect(await page.getByLabel("材質 (選填)", { exact: true }).count()).toBe(1);
  expect(await page.locator('input[name="areaQuantity"]').count()).toBe(0);
  await page.locator('[name="template.item"]').fill("瀏覽器驗收名片");
  expect(await page.locator('input[name="name"]').inputValue()).toBe("瀏覽器驗收名片");
  await page.locator('[name="template.quantity"]').fill("500");
  await page.locator('[name="template.deliveryDate"]').fill("2027-01-10");
  await page.locator('select[name="clientBusinessKey"]').selectOption("CG-CLIENT-01");
  await page.screenshot({
    path: `${directory}/new-order-zh.png`,
    fullPage: true,
    caret: "initial",
  });
  const createdKey = await page.locator('input[name="businessKey"]').inputValue();
  await page.getByRole("button", { name: "建立訂單", exact: true }).click();
  await page.waitForURL(/\/projects$/);
  await page.locator(`a[href="/zh-TW/projects/${createdKey}"]`).first().click();
  await page.waitForURL(/\/projects\/J-/);
  expect(await page.getByText("500", { exact: true }).count()).toBeGreaterThan(0);
  expect(await page.locator('a[href*="/compare"]').count()).toBe(0);
  expect(await page.locator("main").innerText()).not.toContain("專案");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${directory}/order-zh.png`, fullPage: true, caret: "initial" });
  await page.goto(`${origin}/zh-TW/projects/CG-ORDER-007`);
  expect(await page.getByText("紙材", { exact: true }).count()).toBeGreaterThan(0);
  expect(await page.getByText("材質", { exact: true }).count()).toBe(0);
  await page.goto(`${origin}/zh-TW/projects`);
  expect(await page.getByText("生產中", { exact: false }).count()).toBeGreaterThan(0);
  await page.screenshot({ path: `${directory}/orders-zh.png`, fullPage: true, caret: "initial" });
  await page.goto(`${origin}/zh-TW`);
  expect(await page.getByText("確認稿件", { exact: true }).count()).toBeGreaterThan(0);
  expect(await page.locator('a[href*="/compare"]').count()).toBe(0);
  expect(await page.locator("main").innerText()).not.toContain("專案");
  expect(await page.locator("textarea[name=message]").getAttribute("placeholder")).toContain(
    "訂單",
  );
  await page.screenshot({ path: `${directory}/home-zh.png`, fullPage: true, caret: "initial" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/en/projects/new`);
  await page.getByRole("heading", { name: "New order", exact: true }).waitFor();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.locator('input[name="businessKey"]').focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("name"))).toBe("name");
  await page.screenshot({
    path: `${directory}/new-order-en-390.png`,
    fullPage: true,
    caret: "initial",
  });
  await context.clearCookies();
  await context.addCookies([cookie(staffCookie)]);
  await page.goto(`${origin}/zh-TW/settings/template`);
  expect(
    await page
      .getByRole("group", { name: "欄位", exact: true })
      .locator("input:not(:disabled)")
      .count(),
  ).toBe(0);
  expect(await page.getByRole("button", { name: "儲存範本", exact: true }).count()).toBe(0);
  await page.screenshot({
    path: `${directory}/settings-staff-390.png`,
    fullPage: true,
    caret: "initial",
  });
  expect(errors).toEqual([]);
  await context.close();
}, 180000);
