import { randomUUID } from "node:crypto";
import { priceJob } from "../price-list/fixtures";
import { CreateProject } from "@/modules/projects/application/create-project";
import { PrismaProjectWriteRepository } from "@/repositories/prisma/prisma-project-write-repository";
import { quoteDocumentCopy } from "@/modules/localization/quote-document";
import { quoteDraftCopy } from "@/modules/localization/quote-draft";
import { quoteIssueCopy } from "@/modules/localization/quote-issue";
import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { afterAll, beforeAll, it, expect, vi } from "vitest";
import { chromium, type Browser, type Page, type Dialog } from "playwright";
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
  horizonCookie: string,
  viewerCookie: string,
  output = "";
const directory = "foundry/tasks/SB-110/screenshots",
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
  horizonCookie = (await sessions.issueForMembership("membership_horizon_admin", {
    locale: "zh-TW",
    ttlSeconds: 3600,
  }))!.setCookie.split(";")[0]!;
  viewerCookie = (await sessions.issueForMembership("membership_horizon_viewer", {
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

const cookie = (value: string) => ({
  name: value.slice(0, value.indexOf("=")),
  value: value.slice(value.indexOf("=") + 1),
  domain: "localhost",
  path: "/",
  secure: true,
  httpOnly: true,
  sameSite: "Lax" as const,
});
const observations: unknown[] = [];
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.screenshot({ path: `${directory}/${name}-${width}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    observations.push({ name, width, overflow });
    const geometry = await page.locator("#quote-document-save").evaluate((form) => {
      const right = (node: Element) => node.getBoundingClientRect().right;
      return {
        menusAligned: [...form.querySelectorAll("td[class*=menuCell] summary")].every(
          (menu) => Math.abs(right(menu) - right(menu.closest("tr")!)) <= 5,
        ),
        headingsNoWrap: [...form.querySelectorAll("thead th")].every(
          (th) => getComputedStyle(th).whiteSpace === "nowrap",
        ),
        numberRows: [...form.querySelectorAll('tr[data-line-kind="ITEM"]')].map((row) => {
          const cells = [...row.querySelectorAll(":scope > td")].slice(2, 6);
          return {
            tops: cells.map((cell) => cell.getBoundingClientRect().top),
            fit: cells.every((cell) => cell.scrollWidth <= cell.clientWidth + 1),
            cells: cells.map((cell) => ({
              text: cell.textContent,
              width: cell.clientWidth,
              scroll: cell.scrollWidth,
            })),
          };
        }),
      };
    });
    expect(geometry.menusAligned).toBe(true);
    expect(geometry.headingsNoWrap).toBe(true);
    if (width === 390)
      for (const row of geometry.numberRows) {
        expect(new Set(row.tops).size).toBe(1);
        expect(row.fit, JSON.stringify({ name, width, row })).toBe(true);
      }
    expect(overflow).toBe(false);
    if (
      name.includes("large-editable") ||
      (name.startsWith("horizon") && name.includes("issued"))
    ) {
      const sizes = await page
        .locator('tr[data-line-kind="ITEM"]')
        .first()
        .evaluate((row) => {
          return [
            ...row.querySelectorAll(
              'td[data-field="unit"],td[data-field="quantity"],td[data-field="price"]',
            ),
          ].map((cell) => {
            const element = cell.querySelector("input,span") as HTMLElement;
            const css = getComputedStyle(element);
            const probe = document.createElement("span");
            probe.style.cssText = "position:fixed;visibility:hidden;white-space:pre";
            for (const property of [
              "font-family",
              "font-size",
              "font-weight",
              "font-style",
              "font-variant-numeric",
              "letter-spacing",
            ]) {
              probe.style.setProperty(property, css.getPropertyValue(property));
            }
            probe.textContent =
              element instanceof HTMLInputElement ? element.value : element.textContent;
            document.body.append(probe);
            const needed =
              probe.getBoundingClientRect().width +
              parseFloat(css.paddingLeft) +
              parseFloat(css.paddingRight) +
              (element instanceof HTMLInputElement ? 2 : 0) +
              (element.hasAttribute("list") ? 16 : 0);
            probe.remove();
            return {
              field: cell.getAttribute("data-field"),
              needed,
              available: element.clientWidth,
            };
          });
        });
      for (const size of sizes)
        expect(size.available, JSON.stringify(size)).toBeGreaterThanOrEqual(Math.ceil(size.needed));
      if (width === 1440) {
        const remark = await page
          .locator('td[data-field="remark"]')
          .first()
          .evaluate((cell) => {
            const field = cell.querySelector("textarea") ?? cell;
            const css = getComputedStyle(field);
            const probe = document.createElement("span");
            probe.style.cssText = "position:fixed;visibility:hidden;white-space:pre";
            for (const property of [
              "font-family",
              "font-size",
              "font-weight",
              "font-style",
              "letter-spacing",
            ]) {
              probe.style.setProperty(property, css.getPropertyValue(property));
            }
            probe.textContent = "一二三四五六七八";
            document.body.append(probe);
            const needed =
              probe.getBoundingClientRect().width +
              parseFloat(css.paddingLeft) +
              parseFloat(css.paddingRight);
            probe.remove();
            return { needed, available: field.clientWidth };
          });
        expect(remark.available, JSON.stringify(remark)).toBeGreaterThanOrEqual(
          Math.ceil(remark.needed),
        );
        observations.push({ name, width, remark });
      }
      observations.push({ name, width, sizes });
    }
    if (width === 390) {
      const rows = page.locator("#quote-document-save td[data-label]");
      for (const cell of await rows.all()) {
        const box = await cell.boundingBox();
        if (box) expect(box.x >= 0 && box.x + box.width <= 391).toBe(true);
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
}
it.each(["en", "zh-TW"] as const)(
  "quote editor end-to-end in both firms (%s)",
  async (locale) => {
    const c = quoteDocumentCopy(locale),
      d = quoteDraftCopy(locale),
      q = quoteIssueCopy(locale);
    for (const firm of ["print", "horizon"]) {
      const actor = await db.actor(
        firm === "print" ? "membership_chengguang_owner" : "membership_horizon_admin",
      );
      let key: string;
      if (firm === "print") {
        key = `CG-${randomUUID()}`;
        expect(
          (
            await new CreateProject(new PrismaProjectWriteRepository(getPrismaClient())).execute(
              actor,
              {
                businessKey: key,
                currency: "TWD",
                clientMode: "existing",
                clientBusinessKey: "CG-CLIENT-01",
                idempotencyKey: randomUUID(),
                templateValues: {
                  item: "Synthetic editor sample",
                  quantity: "100",
                  deliveryDate: "2027-01-10",
                },
              },
            )
          ).kind,
        ).toBe("CREATED");
      } else key = (await priceJob(actor)).projectKey;
      const ctx = await browser!.newContext({ viewport: { width: 1440, height: 1000 } });
      await ctx.addCookies([cookie(firm === "print" ? ownerCookie : horizonCookie)]);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${origin}/${locale}/projects`);
      await page.goto(`${origin}/${locale}/projects/${key}/quote`);
      await page.getByLabel(`${c.item} 1.1`, { exact: true }).waitFor();
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
        .toBe(`${c.item} 1.1`);
      expect(await page.locator('[aria-invalid="true"]').count()).toBe(0);
      if (firm === "print")
        expect(await page.getByText(c.category, { exact: true }).count()).toBe(0);
      await page.setViewportSize({ width: 1920, height: 1000 });
      const wide = await page.locator("[data-quote-page]").evaluate((el) => ({
        width: el.getBoundingClientRect().width,
        expected: parseFloat(getComputedStyle(el).getPropertyValue("--content-width")),
      }));
      expect(wide.width).toBe(wide.expected);
      observations.push({ name: `${firm}-${locale}-wide`, ...wide });
      await page.screenshot({
        path: `${directory}/${firm}-${locale}-width-1920.png`,
        fullPage: true,
      });
      for (const label of [c.sectionActions, c.more]) {
        const trigger = page.getByLabel(`${label} 1`, { exact: true });
        await trigger.scrollIntoViewIfNeeded();
        const row = trigger.locator("xpath=ancestor::tr");
        const before = (await row.boundingBox())!.height;
        await trigger.focus();
        await page.keyboard.press("Enter");
        const panel = trigger.locator("..").locator("[popover]");
        await panel.waitFor({ state: "visible" });
        expect((await row.boundingBox())!.height).toBe(before);
        expect(await panel.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
        expect(
          await panel
            .locator("button")
            .evaluateAll((buttons) =>
              buttons.every((button) => getComputedStyle(button).whiteSpace === "nowrap"),
            ),
        ).toBe(true);
        await page.keyboard.press("Escape");
        await expect.poll(() => trigger.evaluate((el) => el === document.activeElement)).toBe(true);
      }
      await capture(page, `${firm}-${locale}-new`);
      const fill = async (field: string, value: string) =>
        page.getByLabel(`${field} 1.1`, { exact: true }).fill(value);
      if (firm === "horizon")
        await page
          .getByLabel(`${c.sectionTitle} 1`, { exact: true })
          .fill("Synthetic section / 合成章節");
      await fill(c.item, "Synthetic item / 合成項目");
      await fill(c.unit, "式");
      await fill(c.quantity, "100");
      const previewStarted = Date.now();
      await fill(c.price, "10");
      await expect
        .poll(() => page.locator("[data-quote-totals]").textContent())
        .toContain("NT$1,050");
      observations.push({
        name: `${firm}-${locale}-preview`,
        milliseconds: Date.now() - previewStarted,
      });
      await page.getByRole("button", { name: c.addItem, exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
        .toBe(`${c.item} 1.2`);
      await page.getByLabel(`${c.item} 1.2`, { exact: true }).fill("Incomplete / 未完成");
      await page.getByLabel(`${c.unit} 1.2`, { exact: true }).fill("式");
      await page.getByLabel(`${c.quantity} 1.2`, { exact: true }).fill("1");
      expect(await page.locator("[data-quote-totals]").textContent()).toContain("NT$1,050");
      expect(
        await page.getByLabel(`${c.price} 1.2`, { exact: true }).getAttribute("aria-invalid"),
      ).toBe("true");
      await capture(page, `${firm}-${locale}-incomplete`);
      const menu = page.getByLabel(`${c.lineActions} 1.2`, { exact: true });
      const rowHeight = (await menu.locator("xpath=ancestor::tr").boundingBox())!.height;
      await menu.focus();
      await page.keyboard.press("Enter");
      const menuPanel = menu.locator("..").locator("[popover]");
      await menuPanel.waitFor({ state: "visible" });
      expect((await menu.locator("xpath=ancestor::tr").boundingBox())!.height).toBe(rowHeight);
      expect(await menuPanel.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
      expect(
        await menuPanel
          .locator("button")
          .evaluateAll((buttons) =>
            buttons.every((button) => getComputedStyle(button).whiteSpace === "nowrap"),
          ),
      ).toBe(true);
      await page.screenshot({
        path: `${directory}/${firm}-${locale}-floating-menu-1440.png`,
        fullPage: true,
      });
      await page.keyboard.press("Escape");
      await expect.poll(() => menu.evaluate((node) => node === document.activeElement)).toBe(true);
      await menu.click();
      await menu.locator("..").getByRole("button", { name: c.remove, exact: true }).click();
      await page.locator('button[form="quote-document-save"]:visible').click();
      await expect
        .poll(() => page.locator("h1").textContent())
        .toContain(c.saveStateSaved.replace("{version}", "1"));
      expect(await page.locator("#quote-issue details").first().getAttribute("open")).toBeNull();
      await capture(page, `${firm}-${locale}-saved`);
      // One Back after typing and saving returns to the actual previous page, not
      // the guard's temporary history entry. No application or native dialog.
      let unexpectedDialog = false;
      const onDialog = async (dialog: Dialog) => {
        unexpectedDialog = true;
        await dialog.dismiss();
      };
      page.on("dialog", onDialog);
      await page.goBack();
      await page.waitForURL(`${origin}/${locale}/projects`);
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(unexpectedDialog).toBe(false);
      page.off("dialog", onDialog);
      observations.push({
        name: `${firm}-${locale}-saved-back`,
        presses: 1,
        dialog: false,
        destination: "projects",
      });
      await page.goto(`${origin}/${locale}/projects/${key}/quote`);
      await page.getByLabel(`${c.item} 1.1`, { exact: true }).waitFor();
      // Native reload prompt and browser Back both preserve edited data on Cancel.
      if (firm === "print" && locale === "en") {
        await fill(c.price, "12");
        const dialogEvent = page.waitForEvent("dialog");
        const reload = page.reload().catch(() => null);
        const native = await dialogEvent;
        expect(native.type()).toBe("beforeunload");
        await native.dismiss();
        await reload;
        await page.evaluate(() => history.back());
        await page.getByRole("dialog").waitFor();
        await page.getByRole("dialog").getByRole("button", { name: c.cancel, exact: true }).click();
        expect(await page.getByLabel(`${c.price} 1.1`, { exact: true }).inputValue()).toBe("12");
        const lineMenu = page.getByLabel(`${c.lineActions} 1.1`, { exact: true });
        await lineMenu.focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Escape");
        expect(await lineMenu.evaluate((e) => e === document.activeElement)).toBe(true);
      }
      // In-app Cancel keeps edits. Save-and-leave is explicit and creates exactly one version.
      await fill(c.price, "11");
      await page
        .getByRole("link", { name: locale === "en" ? "Settings" : "設定", exact: true })
        .first()
        .click();
      await page.getByRole("dialog").waitFor();
      await page.getByRole("dialog").getByRole("button", { name: c.cancel, exact: true }).click();
      expect(await page.getByLabel(`${c.price} 1.1`, { exact: true }).inputValue()).toBe("11");
      await page
        .getByRole("link", { name: locale === "en" ? "Settings" : "設定", exact: true })
        .first()
        .click();
      await page.getByRole("dialog").getByRole("button", { name: d.save, exact: true }).click();
      await page.waitForURL(`**/${locale}/settings`);
      await page.goto(`${origin}/${locale}/projects/${key}/quote`);
      await page.getByLabel(`${c.item} 1.1`, { exact: true }).waitFor();
      expect(await page.getByLabel(`${c.price} 1.1`, { exact: true }).inputValue()).toBe("11.00");
      if (firm === "horizon") {
        await fill(c.unit, "公斤");
        await fill(c.quantity, "99999.99");
        await fill(c.price, "4000000.00");
        await page.getByLabel(`${c.remarks} 1.1`, { exact: true }).fill("一二三四五六七八");
        await page.getByLabel(`${c.sectionTitle} 1`, { exact: true }).focus();
        await capture(page, `${firm}-${locale}-large-editable`);
        await page.locator('button[form="quote-document-save"]:visible').click();
        await expect
          .poll(() => page.locator("h1").textContent())
          .toContain(c.saveStateSaved.replace("{version}", "3"));
      }
      await page.locator('button[form="quote-document-prepare"]:visible').click();
      await page.getByRole("button", { name: q.confirm, exact: true }).waitFor();
      if (firm === "print")
        expect(await page.getByRole("link", { name: q.comparison, exact: true }).count()).toBe(0);
      expect(
        await page.locator("#quote-issue details").first().getAttribute("open"),
      ).not.toBeNull();
      await expect
        .poll(() => page.getByRole("button", { name: q.confirm, exact: true }).isEnabled())
        .toBe(true);
      await page.getByRole("button", { name: q.confirm, exact: true }).click();
      await expect
        .poll(() =>
          page
            .locator(
              "#quote-document-save input,#quote-document-save textarea,#quote-document-save select",
            )
            .count(),
        )
        .toBe(0);
      await capture(page, `${firm}-${locale}-issued`);
      if (firm === "print" && locale === "en") {
        await page.getByRole("button", { name: q.revise, exact: true }).click();
        await page.getByLabel(`${c.price} 1.1`, { exact: true }).waitFor();
        expect(
          await page.getByRole("button", { name: q.accept, exact: true }).getAttribute("class"),
        ).not.toContain("primary");
        expect(
          await page.locator('button[form="quote-document-prepare"]:visible').getAttribute("class"),
        ).toContain("primary");
        const versionsBefore = await getPrismaClient().quoteVersion.count({
          where: { organizationId: actor.organizationId },
        });
        await fill(c.price, "99");
        await page.getByRole("link", { name: "Settings", exact: true }).first().click();
        await page
          .getByRole("dialog")
          .getByRole("button", { name: c.leaveWithoutSaving, exact: true })
          .click();
        await page.waitForURL(`**/${locale}/settings`);
        expect(
          await getPrismaClient().quoteVersion.count({
            where: { organizationId: actor.organizationId },
          }),
        ).toBe(versionsBefore);
        await page.goto(`${origin}/${locale}/projects/${key}/quote`);
        expect(await page.getByLabel(`${c.price} 1.1`, { exact: true }).inputValue()).toBe("11.00");
      }
      expect(errors).toEqual([]);
      await ctx.close();
    }
    await writeFile(`${directory}/inspection.json`, JSON.stringify(observations, null, 2));
  },
  240000,
);
it("Viewer still receives no amounts", async () => {
  const ctx = await browser!.newContext({ viewport: { width: 390, height: 1000 } });
  await ctx.addCookies([cookie(viewerCookie)]);
  const page = await ctx.newPage();
  await page.goto(`${origin}/zh-TW/projects/PRJ-XINYI-026/quote`);
  expect(await page.locator("main").textContent()).not.toMatch(/NT\$/);
  await page.screenshot({ path: `${directory}/viewer-390.png`, fullPage: true });
  await ctx.close();
}, 60000);
it("round 3 review/save, notices, leave spacing and focus", async () => {
  const actor = await db.actor("membership_chengguang_owner");
  const key = `CG-${randomUUID()}`;
  const created = await new CreateProject(
    new PrismaProjectWriteRepository(getPrismaClient()),
  ).execute(actor, {
    businessKey: key,
    currency: "TWD",
    clientMode: "existing",
    clientBusinessKey: "CG-CLIENT-01",
    idempotencyKey: randomUUID(),
    templateValues: { item: "Synthetic round three", quantity: "100", deliveryDate: "2027-01-10" },
  });
  expect(created.kind).toBe("CREATED");
  const ctx = await browser!.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([cookie(ownerCookie)]);
  const page = await ctx.newPage(),
    c = quoteDocumentCopy("zh-TW"),
    d = quoteDraftCopy("zh-TW"),
    q = quoteIssueCopy("zh-TW");
  await page.goto(`${origin}/zh-TW/projects/${key}/quote`);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const fill = (field: string, value: string) =>
    page.getByLabel(`${field} 1.1`, { exact: true }).fill(value);
  await fill(c.item, "合成項目");
  await fill(c.unit, "式");
  await fill(c.quantity, "1");
  await fill(c.price, "100");
  const headerSave = page.locator('header button[form="quote-document-save"]');
  await headerSave.click();
  await expect
    .poll(() => page.locator("h1").textContent())
    .toContain(c.saveStateSaved.replace("{version}", "1"));
  await expect.poll(() => headerSave.evaluate((el) => el === document.activeElement)).toBe(true);
  await page.locator('header button[form="quote-document-prepare"]').click();
  await page.getByRole("button", { name: q.confirm, exact: true }).waitFor();
  await fill(c.price, "200");
  await headerSave.click();
  await expect
    .poll(() => page.locator("h1").textContent())
    .toContain(c.saveStateSaved.replace("{version}", "2"));
  await expect
    .poll(() => page.getByRole("button", { name: q.confirm, exact: true }).count())
    .toBe(0);
  await expect
    .poll(() => page.locator('header button[form="quote-document-prepare"]').getAttribute("class"))
    .toContain("primary");
  await expect.poll(() => headerSave.evaluate((el) => el === document.activeElement)).toBe(true);
  await page.getByRole("button", { name: c.applyDiscount, exact: true }).click();
  await expect
    .poll(() =>
      page
        .getByLabel(c.discountAmount, { exact: true })
        .evaluate((el) => el === document.activeElement),
    )
    .toBe(true);
  await page.getByRole("button", { name: c.removeDiscount, exact: true }).click();
  await expect
    .poll(() =>
      page
        .getByRole("button", { name: c.applyDiscount, exact: true })
        .evaluate((el) => el === document.activeElement),
    )
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 1000 });
  await fill(c.price, "300");
  const phoneAction = page.locator('[class*="bottomBar"] button');
  await phoneAction.click();
  await expect
    .poll(() => page.locator("h1").textContent())
    .toContain(c.saveStateSaved.replace("{version}", "3"));
  await expect.poll(() => phoneAction.evaluate((el) => el === document.activeElement)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await fill(c.price, "301");
  const oldMessage = d.saved.replace("{version}", "3");
  expect(await page.getByText(oldMessage, { exact: true }).count()).toBe(0);
  await page.locator('a[href="/zh-TW/projects"]').first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  expect(await dialog.textContent()).not.toContain(oldMessage);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    const layout = await dialog.locator('[class*="leaveActions"]').evaluate((el) => ({
      display: getComputedStyle(el).display,
      gap: getComputedStyle(el).gap,
      margin: getComputedStyle(el).marginTop,
    }));
    expect(layout).toEqual({ display: "flex", gap: "8px", margin: "16px" });
    await page.screenshot({ path: `${directory}/round3-leave-zh-TW-${width}.png`, fullPage: true });
  }
  await dialog.getByRole("button", { name: c.cancel, exact: true }).click();
  await ctx.close();
}, 120000);
