import type { Browser } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { expect } from "vitest";
import { pageRoutes } from "./route-sweep";
export async function oneLookBrowser(
  browser: Browser,
  origin: string,
  cookies: { print: string; manager: string; owner: string },
  client: string,
) {
  const directory = "foundry/tasks/SB-113/screenshots";
  const capture = process.env.SB113_SCREENSHOTS === "1";
  if (capture) await mkdir(directory, { recursive: true });
  const evidence: unknown[] = [];
  for (const [role, cookie] of Object.entries(cookies)) {
    const context = await browser.newContext();
    const [name, ...value] = cookie.split("=");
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
    page.on("pageerror", (e) => errors.push(e.message));
    const job = role === "print" ? "CG-ORDER-001" : "PRJ-XINYI-026";
    const aligned = [
      "/projects",
      `/projects/${job}`,
      `/projects/${job}/quote`,
      `/projects/${job}/actions`,
      "/quotes",
      "/settings",
    ];
    try {
      for (const width of [1920, 390]) {
        await page.setViewportSize({ width, height: 1080 });
        const routes =
          role === "owner" ? Object.values(pageRoutes).flat() : aligned.map((p) => `/{locale}${p}`);
        for (const [index, template] of routes.entries()) {
          const path = template.replace("{locale}", "zh-TW").replace("{client}", client);
          const response = await page.goto(`${origin}${path}`);
          await page.locator("h1").waitFor();
          await page.evaluate(() => document.fonts.ready);
          const metrics = await page.evaluate(() => {
            const title = document.querySelector("main h1"),
              header = title?.closest("header"),
              nav = header?.nextElementSibling;
            const tabs = nav?.tagName === "NAV" ? nav : null;
            const block = (tabs ?? header)?.nextElementSibling;
            return {
              overflow: document.documentElement.scrollWidth > innerWidth,
              overflowingBlocks: [...document.querySelectorAll("main > *, main section")]
                .filter((node) => node.getBoundingClientRect().right > innerWidth)
                .map((node) => ({
                  tag: node.tagName,
                  className: node.className,
                  width: node.getBoundingClientRect().width,
                })),
              title: title?.getBoundingClientRect().x,
              tabs: tabs?.getBoundingClientRect().x,
              ask: header?.querySelector("button[aria-expanded]")?.getBoundingClientRect().x,
              block: block?.getBoundingClientRect().x,
              headerBeforeTabs:
                !tabs ||
                !!(header!.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING),
            };
          });
          expect(
            metrics.overflow,
            `${role} ${width} ${path} overflow: ${JSON.stringify(metrics.overflowingBlocks)}`,
          ).toBe(false);
          if (
            width === 1920 &&
            aligned.some((p) => path === `/zh-TW${p}`) &&
            response?.status() === 200
          ) {
            expect(metrics.headerBeforeTabs).toBe(true);
            if (metrics.ask !== undefined)
              expect(Math.abs(metrics.ask - metrics.title!)).toBeLessThanOrEqual(1);
            if (metrics.tabs !== undefined)
              expect(Math.abs(metrics.tabs - metrics.title!)).toBeLessThanOrEqual(1);
            if (metrics.block !== undefined)
              expect(Math.abs(metrics.block - metrics.title!)).toBeLessThanOrEqual(1);
          }
          const file = `${role}-zh-TW-${index}-${width}.png`;
          if (capture) await page.screenshot({ path: `${directory}/${file}`, fullPage: true });
          evidence.push({
            role,
            width,
            path,
            status: response?.status(),
            finalUrl: new URL(page.url()).pathname,
            file,
            metrics,
          });
        }
      }
      if (role === "owner") {
        await page.setViewportSize({ width: 1920, height: 1080 });
        // The record link owns the row hit area; secondary controls keep their own target.
        await page.goto(`${origin}/en/quotes`);
        const row = page.locator("tbody tr").first();
        const record = row.locator('th[scope="row"] a').first();
        const href = await record.getAttribute("href");
        const cell = row.locator("td").last();
        const box = await cell.boundingBox();
        expect(box).not.toBeNull();
        const hit = await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href"),
          { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 },
        );
        expect(hit).toBe(href);
        await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await page.waitForURL((url) => url.pathname === href);
      }
      if (role === "print") {
        await page.setViewportSize({ width: 1920, height: 1080 });
        for (const [key, path] of [
          ["home", ""],
          ["orders", "/projects"],
          ["order", `/projects/${job}`],
          ["quotes", "/quotes"],
        ]) {
          await page.goto(`${origin}/en${path}`);
          await page.locator("h1").waitFor();
          if (capture)
            await page.screenshot({
              path: `${directory}/print-en-${key}-1920.png`,
              fullPage: true,
            });
        }
        // The job-specific composer survives changing tabs without sending a question.
        await page.goto(`${origin}/en/projects/${job}`);
        await page.getByRole("button", { name: "Ask about this order", exact: true }).click();
        await page.locator('textarea[name="message"]').fill("Keep this unsent question");
        await page
          .getByRole("navigation", { name: "Order workspace navigation" })
          .getByRole("link", { name: "Quote", exact: true })
          .click();
        await page.getByRole("button", { name: "Ask about this order", exact: true }).click();
        await expect
          .poll(() => page.locator('textarea[name="message"]').inputValue())
          .toBe("Keep this unsent question");
        await page.setViewportSize({ width: 390, height: 1080 });
        const summary = page.locator("details > summary").first();
        await summary.focus();
        await page.keyboard.press("Enter");
        expect(await summary.locator("..").getAttribute("open")).not.toBeNull();
      }
      expect(errors, role).toEqual([]);
    } finally {
      await context.close();
    }
  }
  // The standalone identity frame is deliberately outside the workspace alignment rule.
  const identity = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const entry = await identity.newPage();
  await entry.goto(`${origin}/zh-TW/sign-in`);
  await entry.locator("h1").waitFor();
  const box = await entry.locator('[class*="identitySheet"]').boundingBox();
  expect(box?.width).toBe(480);
  expect(Math.abs(box!.x - (1920 - 480) / 2)).toBeLessThanOrEqual(1);
  if (capture)
    await entry.screenshot({ path: `${directory}/identity-zh-TW-1920.png`, fullPage: true });
  await identity.close();
  // Native GET forms remain functional without hydration.
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const [name, ...value] = cookies.owner.split("=");
  await nojs.addCookies([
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
  const page = await nojs.newPage();
  for (const path of ["/projects", "/quotes", "/quotes/prices", "/clients"]) {
    await page.goto(`${origin}/en${path}`);
    const form = page.locator('form[method="get"]').first();
    expect(await form.count(), path).toBe(1);
    const term = "SB113-NO-MATCH";
    if (path === "/quotes") await form.locator("select").selectOption("FINAL");
    else await form.locator('input[name="search"]').fill(term);
    await Promise.all([
      page.waitForURL((url) =>
        path === "/quotes"
          ? url.searchParams.get("status") === "FINAL"
          : url.searchParams.get("search") === term,
      ),
      form.locator('button[type="submit"]').click(),
    ]);
  }
  await nojs.close();
  if (capture) await writeFile(`${directory}/index.json`, JSON.stringify(evidence, null, 2) + "\n");
}
