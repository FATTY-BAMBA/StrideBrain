import { listFilterLoading } from "../design/list-filter-loading";
import { oneLookBrowser } from "../design/one-look-browser";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { localSignInMail, realShellBrowser } from "../sign-in/real-shell-browser";
import { pageRoutes, pageDefects, companyWordDefects } from "../design/route-sweep";
import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { workerRun } from "../database/worker";
import { assistantDatabase } from "../assistant/database-fixture";
import { issuedPrice, priceItem, priceJob, priceServices } from "../price-list/fixtures";
import { getPrismaClient } from "../database/owner-prisma";
import { DemoSessionService } from "@/modules/runtime-context/demo-session-service";
import {
  PrismaDemoSessionRepository,
  type PrismaDemoSessionDatabase,
} from "@/repositories/prisma/prisma-demo-session-repository";

const suite =
  (process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL)
    ? describe.sequential
    : describe.skip;
suite("private quote routes through a running Next HTTP server", () => {
  let mail: Awaited<ReturnType<typeof localSignInMail>>;
  let server: ChildProcess | undefined;
  let origin: string;
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  let projectKey: string;
  let ownerCookie: string;
  let viewerCookie: string;
  let printCookie: string;
  let serverOutput = "";
  const secret = randomBytes(32).toString("base64url");
  async function startServer(real: boolean | "both" = false) {
    serverOutput = "";
    const socket = createServer();
    socket.listen(0, "127.0.0.1");
    await once(socket, "listening");
    const address = socket.address();
    if (!address || typeof address === "string") throw Error("PORT_REQUIRED");
    const port = address.port;
    await new Promise<void>((resolve, reject) =>
      socket.close((error) => (error ? reject(error) : resolve())),
    );
    // Next normalizes loopback request URLs to localhost; keep the configured origin identical.
    origin = `http://localhost:${port}`;
    server = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)],
      {
        cwd: process.cwd(),
        // Only synthetic credentials and the managed worker DB enter the child.
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          TMPDIR: process.env.TMPDIR,
          NODE_ENV: "development",
          NEXT_TELEMETRY_DISABLED: "1",
          NODE_OPTIONS: mail.nodeOptions,
          STRIDEBRAIN_SIGN_IN_MODE: real === "both" ? "both" : real ? "real" : "demo",
          STRIDEBRAIN_AUTH_SECRET: "synthetic-real-shell-secret-at-least-32-characters",
          STRIDEBRAIN_GOOGLE_CLIENT_ID: "synthetic",
          STRIDEBRAIN_GOOGLE_CLIENT_SECRET: "synthetic",
          STRIDEBRAIN_RESEND_API_KEY: "synthetic",
          STRIDEBRAIN_MAIL_FROM: "sender@example.invalid",
          STRIDEBRAIN_MAIL_REPLY_TO: "reply@example.invalid",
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
      const timer = setTimeout(() => reject(Error(`NEXT_START_TIMEOUT\n${serverOutput}`)), 60_000);
      const read = (chunk: Buffer) => {
        serverOutput = (serverOutput + chunk.toString()).slice(-6000);
        if (serverOutput.includes("Ready in")) {
          clearTimeout(timer);
          resolve();
        }
      };
      server!.stdout!.on("data", read);
      server!.stderr!.on("data", read);
      server!.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      server!.once("exit", (code) => {
        clearTimeout(timer);
        reject(Error(`NEXT_EXIT_${code}\n${serverOutput}`));
      });
    });
  }
  async function stopServer() {
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      const timer = setTimeout(() => server?.kill("SIGKILL"), 5000);
      await exited;
      clearTimeout(timer);
    }
  }
  beforeAll(async () => {
    if (!workerRun()) throw Error("MANAGED_LOCAL_DATABASE_REQUIRED");
    db = await assistantDatabase();
    mail = await localSignInMail();
    const owner = await db.actor();
    const source = await priceJob(owner);
    await issuedPrice(owner, source, [priceItem()]);
    const job = await priceJob(owner);
    projectKey = job.projectKey;
    const saved = await priceServices().save.execute(owner, {
      projectKey,
      baseVersionId: null,
      preparationToken: null,
      idempotencyKey: crypto.randomUUID(),
      sections: [{ title: "Ceilings", categoryId: "DEMOLITION_CEILING", lines: [priceItem()] }],
      discount: { label: "", amount: "0" },
    });
    expect(saved.kind).toBe("SAVED");
    const sessions = new DemoSessionService(
      new PrismaDemoSessionRepository(getPrismaClient() as unknown as PrismaDemoSessionDatabase),
      secret,
    );
    ownerCookie = (await sessions.issueForMembership("membership_horizon_admin", {
      locale: "zh-TW",
      ttlSeconds: 3600,
    }))!.setCookie.split(";")[0]!;
    viewerCookie = (await sessions.issueForMembership("membership_horizon_viewer", {
      locale: "zh-TW",
      ttlSeconds: 3600,
    }))!.setCookie.split(";")[0]!;
    printCookie = (await sessions.issueForMembership("membership_chengguang_owner", {
      locale: "zh-TW",
      ttlSeconds: 3600,
    }))!.setCookie.split(";")[0]!;
    await startServer();
  }, 90_000);
  afterAll(async () => {
    await stopServer();
    await mail?.close();
    await db?.close();
  });
  it("shows the order overview, artwork, ticket and a working header stage control", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext();
      const [name, ...value] = printCookie.split("=");
      await context.addCookies([
        {
          name: name!,
          value: value.join("="),
          domain: "localhost",
          path: "/",
          secure: true,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
      const page = await context.newPage();
      const statusDirectory = "foundry/tasks/SB-123/screenshots";
      const captureStatus = process.env.SB123_SCREENSHOTS === "1";
      if (captureStatus) await mkdir(statusDirectory, { recursive: true });
      const directory = "foundry/tasks/SB-114/screenshots";
      const capture = process.env.SB114_SCREENSHOTS === "1";
      if (capture) await mkdir(directory, { recursive: true });
      for (const locale of ["en", "zh-TW"])
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
          await page.goto(origin + "/" + locale + "/projects/new");
          await page.locator('select[name="template.paymentStatus"]').waitFor();
          await page.evaluate(() => document.fonts.ready);
          for (const key of ["paymentStatus", "invoiceStatus"]) {
            const choice = page.locator(`select[name="template.${key}"]`);
            expect(await choice.inputValue()).toBe("");
            expect(await choice.evaluate((e) => e.hasAttribute("required"))).toBe(false);
            if (width === 390)
              expect(
                await choice.evaluate(
                  (e) => e.getBoundingClientRect().width >= e.parentElement!.clientWidth - 1,
                ),
              ).toBe(true);
          }
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          if (captureStatus)
            await page.screenshot({
              path: `${statusDirectory}/${locale}-new-${width}.png`,
              fullPage: true,
              style: "nextjs-portal {display:none;}",
            });
          for (const [key, suffix] of [
            ["empty", "003"],
            ["approved", "001"],
            ["blocked", "006"],
            ["ticket", "001/ticket"],
          ] as const) {
            const base = `/${locale}/projects/CG-ORDER-`;
            const response = await page.goto(origin + base + suffix);
            expect(response?.status()).toBe(200);
            await page.locator("main h1").waitFor();
            await page.evaluate(() => document.fonts.ready);
            if (key === "approved") {
              const facts = await page.locator("main dl").allInnerTexts();
              expect(facts.join(" ")).toContain(locale === "en" ? "Deposit received" : "已收訂金");
              expect(facts.join(" ")).toContain(locale === "en" ? "Issued" : "已開");
              if (captureStatus)
                await page.screenshot({
                  path: `${statusDirectory}/${locale}-order-${width}.png`,
                  fullPage: true,
                  style: "nextjs-portal {display:none;}",
                });
            }
            if (key === "ticket")
              expect(await page.locator("main").innerText()).not.toMatch(
                /收款狀態|發票|已收訂金|Payment|Invoice|Deposit received/,
              );
            const header = page.locator("main header").first();
            expect(await header.innerText()).toContain("CG-ORDER-" + suffix.slice(0, 3));
            expect(await header.innerText()).toContain(
              locale === "en" ? "Delivery date" : "交貨日期",
            );
            const tabs = page.locator("main header + nav").first();
            expect(await tabs.locator("a").count()).toBe(2);
            expect(await tabs.locator('[aria-current="page"]').getAttribute("href")).toBe(
              base + suffix.slice(0, 3),
            );
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(width);
            expect(await page.locator("main").innerText()).not.toMatch(
              /unavailable with your current access|依您目前的權限|目前角色無權查看|Restricted for this role/,
            );
            if (key === "ticket") {
              expect(await header.locator("a").first().getAttribute("href")).toBe(base + "001");
              expect(await page.locator("article").innerText()).not.toContain("NT$");
            } else {
              const artwork = page.locator('[aria-labelledby="artwork-title"]');
              expect(await artwork.locator("input[type=file]").isVisible()).toBe(false);
              expect(await artwork.locator("details").getAttribute("open")).toBeNull();
              if (key === "approved" || key === "blocked") {
                const positions = await artwork
                  .locator('[class*="statuses"] > div')
                  .evaluateAll((groups) =>
                    groups.map((group) => ({
                      heading: group.querySelector("h3")!.getBoundingClientRect().top,
                      badge: group.querySelector("span")!.getBoundingClientRect().top,
                    })),
                  );
                expect(positions).toHaveLength(2);
                for (const part of ["heading", "badge"] as const)
                  expect(
                    Math.abs(positions[0]![part] - positions[1]![part]),
                    key + " " + part + " " + width,
                  ).toBeLessThanOrEqual(1);
              }
              if (key === "approved") {
                const titles = await artwork.locator("li h3").allTextContents();
                expect(titles[0]).toContain("synthetic-v2.pdf");
                expect(titles[1]).toContain("synthetic-v1.pdf");
                const remove = artwork.getByRole("button", {
                  name: locale === "en" ? "Remove file" : "移除檔案",
                  exact: true,
                });
                await remove.click();
                const dialog = page.getByRole("dialog", {
                  name: locale === "en" ? "Remove this file?" : "移除這個檔案？",
                });
                await dialog.waitFor();
                expect(await dialog.innerText()).toContain("v1 · synthetic-v1.pdf");
                expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(
                  locale === "en" ? "Cancel" : "取消",
                );
                await page.keyboard.press("Escape");
                await dialog.waitFor({ state: "hidden" });
                expect(await remove.isVisible()).toBe(true);
                expect(await artwork.innerText()).toContain("PDF · 1 KB");
                expect(await artwork.innerText()).toContain("2026-12-08 08:00");
                expect(await artwork.locator('li [class*="danger"]').count()).toBe(1);
                expect(await artwork.locator('li [class*="outline"]').count()).toBe(1);
              }
              if (key === "empty") {
                expect(await page.locator("#commercial-position").innerText()).toContain(
                  locale === "en" ? "No quote yet" : "尚無報價",
                );
                const emptyStyles = await page
                  .locator(
                    '#commercial-position section[class*="empty"], [aria-labelledby="artwork-title"] section[class*="empty"]',
                  )
                  .evaluateAll((nodes) =>
                    nodes.map((node) => {
                      const css = getComputedStyle(node);
                      return [css.borderTopWidth, css.paddingTop, css.paddingBottom];
                    }),
                  );
                expect(emptyStyles).toHaveLength(2);
                expect(emptyStyles[0]).toEqual(["0px", "0px", "0px"]);
                expect(parseFloat(emptyStyles[1]![0]!)).toBeGreaterThan(0);
                expect(parseFloat(emptyStyles[1]![1]!)).toBeGreaterThan(0);
                const primary = page.locator('main a[class*="primary"]');
                expect(await primary.innerText()).toBe(
                  locale === "en" ? "Draft quote" : "草擬報價",
                );
                expect(await primary.getAttribute("href")).toBe(base + "003/quote");
                if (width === 390)
                  expect((await primary.boundingBox())!.width).toBe(
                    (await tabs.boundingBox())!.width,
                  );
              }
              if (key === "blocked")
                expect(await page.locator('main a[class*="primary"]').getAttribute("href")).toBe(
                  base + "006#artwork-title",
                );
            }
            if (capture)
              await page.screenshot({
                path: `${directory}/${locale}-${key}-${width}.png`,
                style: "nextjs-portal { display:none; }",
                fullPage: true,
              });
            if (key === "empty") {
              const edit = page.getByText(locale === "en" ? "Edit order details" : "編輯訂單資料", {
                exact: true,
              });
              await edit.click();
              const form = page.locator('form:has(input[name="deliveryDate"])');
              for (const key of ["paymentStatus", "invoiceStatus"]) {
                const select = form.locator(`select[name="${key}"]`);
                expect(await select.inputValue()).toBe("");
                if (width === 390)
                  expect(
                    await select.evaluate(
                      (e) => e.getBoundingClientRect().width >= e.parentElement!.clientWidth - 1,
                    ),
                  ).toBe(true);
              }
              const panel = form.locator("..");
              const dimensions = await panel.evaluate((node) => ({
                width: node.getBoundingClientRect().width,
                max: parseFloat(getComputedStyle(node).getPropertyValue("--form-width")),
                top: node.getBoundingClientRect().top,
                columns: getComputedStyle(
                  node.querySelector('[class*="formGrid"]')!,
                ).gridTemplateColumns.split(" ").length,
                overflow: document.documentElement.scrollWidth > innerWidth,
              }));
              const button = (await edit.boundingBox())!;
              expect(dimensions.width).toBeLessThanOrEqual(dimensions.max);
              expect(dimensions.columns).toBe(width === 1440 ? 2 : 1);
              expect(Math.abs(dimensions.top - button.y - button.height - 16)).toBeLessThanOrEqual(
                1,
              );
              expect(dimensions.overflow).toBe(false);
              if (capture)
                await page.screenshot({
                  path: `${directory}/${locale}-edit-${width}.png`,
                  style: "nextjs-portal {display:none;}",
                  fullPage: true,
                });
            }
          }
        }
      await page.goto(origin + "/en/projects/CG-ORDER-003");
      await page.getByText("Edit order details", { exact: true }).click();
      expect(await page.locator("input[name=deliveryDate]").isVisible()).toBe(true);
      await page.locator('select[name="paymentStatus"]').selectOption("deposit");
      await page.locator('select[name="invoiceStatus"]').selectOption("issued");
      await page.getByRole("button", { name: "Save fields", exact: true }).click();
      await page.locator("main dd").filter({ hasText: "Deposit received" }).waitFor();
      await page.reload();
      await page.locator("main dd").filter({ hasText: "Issued" }).waitFor();
      await page.getByText("Use a cloud link instead", { exact: true }).click();
      expect(await page.locator("input[name=url]").getAttribute("pattern")).toBe("https://.*");
      await page.locator("#artwork-link input[name=name]").fill("Synthetic proof");
      await page
        .locator("#artwork-link input[name=url]")
        .fill("https://example.invalid/order-proof");
      await page.getByRole("button", { name: "Add link", exact: true }).click();
      await page.getByText("External link: contents may change", { exact: true }).waitFor();
      expect(
        await page.locator('[aria-labelledby="artwork-title"] li h3').first().innerText(),
      ).toContain("Synthetic proof");
      for (const [from, to, value] of [
        ["Quote", "Inquiry", "DISCOVERY"],
        ["Inquiry", "Quote", "QUOTE_REVIEW"],
      ] as const) {
        await page.getByRole("button", { name: "Change stage: " + from }).click();
        await page.locator("dialog select").selectOption(value);
        await page.getByRole("button", { name: "Save stage" }).click();
        await page.getByRole("button", { name: "Change stage: " + to }).waitFor();
        await page.goto(origin + "/en/projects");
        const row = page
          .locator("tr")
          .filter({ has: page.locator('a[href="/en/projects/CG-ORDER-003"]') });
        expect(await row.getByRole("button", { name: "Change stage: " + to }).count()).toBe(1);
        await page.goto(origin + "/en/projects/CG-ORDER-003");
      }
      const [ownerName, ...ownerValue] = ownerCookie.split("=");
      await context.addCookies([
        {
          name: ownerName!,
          value: ownerValue.join("="),
          domain: "localhost",
          path: "/",
          secure: true,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
        await page.goto(origin + "/en/projects/" + projectKey);
        await page.locator("main h1").waitFor();
        await page.evaluate(() => document.fonts.ready);
        const primary = page.locator('main a[class*="primary"]');
        const compare = page.locator('main a[href$="/compare"][class*="secondary"]');
        expect(await primary.innerText()).toBe("Issue quote");
        const first = (await primary.boundingBox())!,
          second = (await compare.boundingBox())!;
        const tabs = (await page.locator("main header + nav").first().boundingBox())!;
        expect(Math.abs(first.x - tabs.x)).toBeLessThanOrEqual(1);
        if (width === 1440) {
          expect(Math.abs(first.y - second.y)).toBeLessThanOrEqual(1);
          expect(second.x).toBeGreaterThan(first.x + first.width);
        } else {
          expect(Math.abs(first.x - second.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(first.width - second.width)).toBeLessThanOrEqual(1);
          expect(Math.abs(first.width - tabs.width)).toBeLessThanOrEqual(1);
          expect(second.y).toBeGreaterThan(first.y + first.height);
        }
        if (capture)
          await page.screenshot({
            path: `${directory}/en-actions-${width}.png`,
            style: "nextjs-portal {display:none;}",
            fullPage: true,
          });
      }
    } finally {
      await browser.close();
    }
  }, 180000);
  it("sweeps every page as owner and Viewer in both languages over HTTP", async () => {
    const client = await getPrismaClient().client.findFirstOrThrow({
      where: { organizationId: "org_horizon" },
    });
    const [printProjects, printClients, printItems] = await Promise.all([
      getPrismaClient().project.findMany({
        where: { organizationId: "org_chengguang" },
        select: { nameEn: true, nameZhTw: true },
      }),
      getPrismaClient().client.findMany({
        where: { organizationId: "org_chengguang" },
        select: { nameEn: true, nameZhTw: true },
      }),
      getPrismaClient().quoteItem.findMany({
        where: { organizationId: "org_chengguang" },
        select: { description: true, descriptionEn: true, descriptionZhTw: true },
      }),
    ]);
    const storedNames = [
      ...printProjects.flatMap((row) => [row.nameEn, row.nameZhTw]),
      ...printClients.flatMap((row) => [row.nameEn, row.nameZhTw]),
      ...printItems.flatMap((row) => [
        row.description ?? "",
        row.descriptionEn,
        row.descriptionZhTw,
      ]),
    ];
    const defects: string[] = [];
    for (const [role, cookie] of [
      ["owner", ownerCookie],
      ["viewer", viewerCookie],
      ["print", printCookie],
    ] as const) {
      for (const locale of ["en", "zh-TW"]) {
        for (const template of Object.values(pageRoutes).flat()) {
          const path = template
            .replace("{locale}", locale)
            .replace("{client}", role === "print" ? "CG-CLIENT-01" : client.businessKey)
            .replace("PRJ-XINYI-026", role === "print" ? "CG-ORDER-001" : "PRJ-XINYI-026");
          const response = await fetch(`${origin}${path}`, {
            headers: { cookie, "user-agent": "Twitterbot" },
            signal: AbortSignal.timeout(60_000),
          });
          const html = await response.text();
          for (const foreign of [
            "PRJ-NORTH-001",
            "PRJ-NORTH-002",
            "Restricted Flagship",
            "Northern Showroom",
            "北境展示店",
          ])
            expect(html, `${role} ${path}`).not.toContain(foreign);
          // This route denies the Viewer; it is not a page that role may open.
          if (role === "viewer" && path.endsWith("/quotes/prices")) {
            expect(html).not.toMatch(/NT\$[0-9]/);
            continue;
          }
          // The ticket inventory targets the print firm. These Horizon sessions must be denied;
          // authorized owner/Viewer ticket rendering is covered by artwork browser evidence.
          if (role !== "print" && path.endsWith("/CG-ORDER-001/ticket")) {
            expect(response.status, path).toBe(404);
            expect(html).not.toContain("synthetic-v2.pdf");
            continue;
          }
          if (role === "print" && path.endsWith("/actions")) {
            expect(response.status, path).toBe(404);
            continue;
          }
          const denied =
            role === "viewer" && (/\/clients(?:\/|$)/.test(path) || path.endsWith("/projects/new"));
          // Real-sign-in pages are deliberately absent in default demo mode.
          const realOnly = /\/(?:no-access|choose-firm|sign-in\/complete|settings\/people)$/.test(
            path,
          );
          if (path.endsWith("/nothing-here") || denied || realOnly) {
            expect(response.status, path).toBe(404);
            continue;
          }
          expect(response.status, `${role} ${path}`).toBe(200);
          for (const defect of pageDefects(html)) defects.push(`${role} ${path}: ${defect}`);
          if (role === "print")
            for (const defect of companyWordDefects(html, locale, storedNames))
              defects.push(`${role} ${path}: ${defect}`);
        }
      }
    }
    console.info("SB077_ROUTE_SWEEP", JSON.stringify(defects));
    expect(defects).toEqual([]);
  }, 240_000);
  it("print owner wording and static roles survive interactive page navigation in both languages", async () => {
    await stopServer();
    await startServer("both");
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const [name, ...value] = printCookie.split("=");
    await context.addCookies([
      {
        name: name!,
        value: value.join("="),
        domain: "localhost",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const directory = "foundry/tasks/SB-112/screenshots";
    if (process.env.SB112_SCREENSHOTS === "1") await mkdir(directory, { recursive: true });
    try {
      for (const locale of ["en", "zh-TW"] as const) {
        for (const [key, path] of [
          ["home", ""],
          ["quotes", "/quotes"],
          ["client", "/clients/CG-CLIENT-01"],
          ["settings", "/settings"],
          ["quote", "/projects/CG-ORDER-001/quote"],
          ["order", "/projects/CG-ORDER-001"],
          ["people", "/settings/people"],
        ]) {
          const response = await page.goto(`${origin}/${locale}${path}`);
          expect(response?.status(), path).toBe(200);
          await page.locator("h1").waitFor();
          expect(companyWordDefects(await page.content(), locale), `${locale} ${path}`).toEqual([]);
          if (key === "home") expect(await page.locator("#learned-title").count()).toBe(0);
          if (key === "client")
            expect(await page.locator("body").innerText()).toContain(
              locale === "en" ? "Inquiry" : "詢價",
            );
          if (key === "order")
            expect(await page.locator("body").innerText()).not.toMatch(/\{(?:order|job)\}/);
          if (key === "settings")
            expect(await page.locator("body").innerText()).toContain(
              locale === "en" ? "AI: off" : "AI：已關閉",
            );
          if (process.env.SB112_SCREENSHOTS === "1")
            await page.screenshot({
              path: `${directory}/print-${locale}-${key}-1440.png`,
              fullPage: true,
            });
          if (key === "people") {
            await page
              .getByRole("button", {
                name: locale === "en" ? "Invite person" : "邀請成員",
                exact: true,
              })
              .click();
            await page.getByRole("dialog").waitFor();
            expect(companyWordDefects(await page.content(), locale)).toEqual([]);
            expect(await page.getByRole("dialog").innerText()).toContain(
              locale === "en" ? "Project manager" : "專案經理",
            );
            if (process.env.SB112_SCREENSHOTS === "1")
              await page.screenshot({
                path: `${directory}/print-${locale}-invite-1440.png`,
                fullPage: true,
              });
          }
        }
      }
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      await browser.close();
      await stopServer();
      await startServer();
    }
  }, 180_000);
  it("preserves list choices and typing while scripts are delayed", async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      await listFilterLoading(browser, origin, { owner: ownerCookie, print: printCookie });
    } finally {
      await browser.close();
    }
  }, 120_000);
  it("applies the shared frame at desktop and phone widths, preserving identity, keyboard and native GET lists", async () => {
    await stopServer();
    await startServer("both");
    const sessions = new DemoSessionService(
      new PrismaDemoSessionRepository(getPrismaClient() as unknown as PrismaDemoSessionDatabase),
      secret,
    );
    const manager = (await sessions.issueForMembership("membership_horizon_mei", {
      locale: "zh-TW",
      ttlSeconds: 3600,
    }))!.setCookie.split(";")[0]!;
    const client = await getPrismaClient().client.findFirstOrThrow({
      where: { organizationId: "org_horizon" },
    });
    const browser = await chromium.launch({ headless: true });
    try {
      await oneLookBrowser(
        browser,
        origin,
        { print: printCookie, manager, owner: ownerCookie },
        client.businessKey,
      );
    } finally {
      await browser.close();
      await stopServer();
      await startServer();
    }
  }, 300_000);
  it("returns identical 404 pages without job tabs for unknown, unassigned and foreign jobs on every tab", async () => {
    const otherJob = await getPrismaClient().project.findFirstOrThrow({
      where: { organizationId: { not: "org_horizon" } },
    });
    for (const locale of ["en", "zh-TW"]) {
      let expected: string | undefined;
      for (const segment of ["", "/quote", "/compare", "/actions"]) {
        for (const key of ["NO-SUCH-JOB", otherJob.businessKey, "PRJ-ACTIVE-003"]) {
          const response = await fetch(`${origin}/${locale}/projects/${key}${segment}`, {
            headers: { cookie: viewerCookie, "user-agent": "Twitterbot" },
            signal: AbortSignal.timeout(60_000),
          });
          expect(response.status, `${key}${segment}`).toBe(404);
          const html = await response.text();
          const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, "");
          expect(visible).not.toContain(key);
          expect(html).not.toMatch(/aria-label="(?:Project workspace navigation|專案工作區導覽)"/);
          expected ??= visible;
          expect(visible).toBe(expected);
        }
      }
      const response = await fetch(`${origin}/${locale}/projects/new`, {
        headers: { cookie: viewerCookie, "user-agent": "Twitterbot" },
      });
      expect(response.status).toBe(404);
      expect(await response.text()).not.toContain('id="job-draft-text"');
    }
  }, 180_000);
  it("keeps unknown and foreign client addresses non-disclosing", async () => {
    const client = await getPrismaClient().client.findFirstOrThrow({
      where: { organizationId: { not: "org_horizon" } },
    });
    for (const locale of ["en", "zh-TW"])
      for (const key of ["NO-SUCH-CLIENT", client.businessKey]) {
        const response = await fetch(`${origin}/${locale}/clients/${key}`, {
          headers: { cookie: ownerCookie, "user-agent": "Twitterbot" },
        });
        expect(response.status).toBe(404);
        const html = await response.text();
        expect(
          html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]*>/g, ""),
        ).not.toContain(key);
      }
  });
  it("foreign quote documents and comparison API inputs match missing ids", async () => {
    const foreign = await getPrismaClient().quoteVersion.findFirstOrThrow({
      where: { organizationId: "org_northern" },
    });
    const job = await getPrismaClient().project.findFirstOrThrow({
      where: { organizationId: "org_northern" },
    });
    for (const locale of ["en", "zh-TW"]) {
      for (const method of ["GET", "POST"]) {
        const responses = [];
        for (const key of [job.businessKey, "MISSING-JOB"]) {
          const r = await fetch(`${origin}/api/projects/${key}/quote-comparison?locale=${locale}`, {
            method,
            headers: { cookie: ownerCookie, origin },
          });
          responses.push({ status: r.status, body: await r.text() });
        }
        expect(responses[0]).toEqual(responses[1]);
        expect(responses[0]!.status).toBe(404);
      }
      const documents = [];
      for (const id of [foreign.id, "missing-version"]) {
        const r = await fetch(`${origin}/api/quotes/${id}/pdf?locale=${locale}`, {
          headers: { cookie: ownerCookie },
        });
        documents.push({ status: r.status, body: await r.text() });
      }
      expect(documents[0]).toEqual(documents[1]);
      expect(documents[0]!.status).toBe(404);
      const suggestions = [];
      for (const key of [job.businessKey, "MISSING-JOB"]) {
        const r = await fetch(`${origin}/api/quotes/prices`, {
          method: "POST",
          headers: {
            cookie: ownerCookie,
            origin,
            "content-type": "application/json",
            "x-stridebrain-price-read": "1",
          },
          body: JSON.stringify({
            locale,
            mode: "SUGGEST",
            search: "stone",
            unit: "",
            page: 1,
            projectKey: key,
          }),
        });
        suggestions.push({ status: r.status, body: await r.text() });
      }
      expect(suggestions[0]).toEqual(suggestions[1]);
      expect(suggestions[0]!.status).toBe(404);
    }
  }, 90000);
  const comparison = (cookie = ownerCookie, body?: string) =>
    fetch(`${origin}/api/projects/${projectKey}/quote-comparison?locale=zh-TW`, {
      method: "POST",
      headers: { origin, cookie },
      ...(body === undefined ? {} : { body }),
      signal: AbortSignal.timeout(60_000),
    });
  const prices = (cookie = ownerCookie) =>
    fetch(`${origin}/api/quotes/prices`, {
      method: "POST",
      headers: {
        origin,
        cookie,
        "content-type": "application/json",
        "x-stridebrain-price-read": "1",
      },
      body: JSON.stringify({
        locale: "zh-TW",
        mode: "SUGGEST",
        search: "天花",
        unit: "",
        page: 1,
        projectKey,
      }),
      signal: AbortSignal.timeout(60_000),
    });
  it("Run and Refresh accept empty HTTP POSTs, persist audited results, and GET does not write", async () => {
    const prisma = getPrismaClient();
    const before = await prisma.comparisonRun.count();
    for (const body of [undefined, ""]) {
      const response = await comparison(ownerCookie, body);
      expect(response.status, serverOutput).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const result = await response.json();
      expect(result.kind).toBe("CURRENT");
      expect(result.jobs).toHaveLength(3);
    }
    expect(await prisma.comparisonRun.count()).toBe(before + 2);
    const runs = await prisma.comparisonRun.findMany({
      where: { activeProject: { businessKey: projectKey } },
      select: { id: true },
    });
    expect(
      await prisma.auditEvent.count({
        where: { comparisonRunId: { in: runs.map((run) => run.id) } },
      }),
    ).toBeGreaterThanOrEqual(2);
    const start = performance.now();
    const read = await fetch(`${origin}/api/projects/${projectKey}/quote-comparison?locale=zh-TW`, {
      headers: { cookie: ownerCookie },
      signal: AbortSignal.timeout(60_000),
    });
    expect((await read.json()).kind).toBe("CURRENT");
    console.info(`QUOTE_PANEL_WARM_HTTP_GET_MS=${(performance.now() - start).toFixed(2)}`);
    expect(await prisma.comparisonRun.count()).toBe(before + 2);
    expect((await comparison(ownerCookie, " ")).status).toBe(404);
    expect(await prisma.comparisonRun.count()).toBe(before + 2);
  }, 90_000);
  it("price suggestions traverse Next, authentication and the real read repository", async () => {
    const response = await prices();
    expect(response.status, serverOutput).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const result = await response.json();
    expect(result.kind).toBe("AVAILABLE");
    expect(
      result.rows.some(
        (row: { description: string; unitPrice: string }) =>
          row.description === "天花板" && row.unitPrice === "3500",
      ),
    ).toBe(true);
  }, 90_000);
  it("both HTTP routes deny a Viewer and an anonymous caller without creating a run", async () => {
    const before = await getPrismaClient().comparisonRun.count();
    for (const cookie of [viewerCookie, ""]) {
      for (const request of [comparison, prices]) {
        const response = await request(cookie);
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ kind: "UNAVAILABLE" });
      }
    }
    expect(await getPrismaClient().comparisonRun.count()).toBe(before);
  }, 30_000);
  it("refreshes the real identity shell after email OTP, company switch, logout and revocation without reload", async () => {
    await stopServer();
    await startServer(true);
    await realShellBrowser(origin, mail, () => serverOutput);
  }, 180_000);
});
