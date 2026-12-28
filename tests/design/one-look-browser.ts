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
  const directory = "foundry/tasks/SB-113/screenshots-part-two";
  const capture = process.env.SB113_SCREENSHOTS === "1";
  if (capture) await mkdir(directory, { recursive: true });
  const evidence: unknown[] = [];
  // Round 1: actual control geometry, both companies, and fresh requested evidence.
  const roundDirectory = "foundry/tasks/SB-113/screenshots-round-one";
  if (capture) await mkdir(roundDirectory, { recursive: true });
  for (const role of ["owner", "print"] as const) {
    const context = await browser.newContext();
    const [name, ...value] = cookies[role].split("=");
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
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1080 });
      if (role === "print") {
        for (const locale of ["zh-TW", "en"]) {
          const zh = locale === "zh-TW";
          await page.goto(`${origin}/${locale}/projects/CG-ORDER-001`);
          const artwork = page.locator('[aria-labelledby="artwork-title"]');
          const withdraw = zh ? "取消確認" : "Remove approval";
          for (const name of [zh ? "移除檔案" : "Remove file", withdraw]) {
            const opener = artwork.getByRole("button", { name, exact: true });
            await opener.click();
            const dialog = artwork.getByRole("dialog");
            await dialog.waitFor();
            if (name === withdraw) {
              expect(await dialog.locator("h2").innerText()).toBe(
                zh ? "取消這個版本的確認？" : "Remove approval for this version?",
              );
              expect(await dialog.locator("strong").innerText()).toBe("v2 · synthetic-v2.pdf");
              const reason = dialog.getByLabel(zh ? "取消原因" : "Reason");
              expect(await reason.evaluate((e) => e === document.activeElement)).toBe(true);
              expect(
                await dialog.locator("form").evaluate((e) => getComputedStyle(e).borderTopWidth),
              ).toBe("0px");
              const confirm = await dialog
                .getByRole("button", { name: withdraw, exact: true })
                .boundingBox();
              const back = await dialog
                .getByRole("button", { name: zh ? "返回" : "Back", exact: true })
                .boundingBox();
              expect(back!.x - confirm!.x - confirm!.width).toBeGreaterThanOrEqual(8);
              expect(back!.y).toBe(confirm!.y);
              expect([confirm!.height, back!.height]).toEqual([44, 44]);
              expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
            }
            const difference = await dialog.evaluate((element) => {
              const { top, bottom } = element.getBoundingClientRect();
              return Math.abs(top - (window.innerHeight - bottom));
            });
            expect(difference, `${name} at ${width}px`).toBeLessThanOrEqual(2);
            await page.keyboard.press("Escape");
            await dialog.waitFor({ state: "hidden" });
            expect(await opener.evaluate((e) => e === document.activeElement)).toBe(true);
            if (name === withdraw) {
              expect(
                await artwork.locator("li").filter({ hasText: "synthetic-v2.pdf" }).innerText(),
              ).toContain(zh ? "可印刷" : "Approved for printing");
              await opener.click();
              await dialog.getByRole("button", { name: zh ? "返回" : "Back", exact: true }).click();
              expect(await opener.evaluate((e) => e === document.activeElement)).toBe(true);
            }
          }
        }
      }
      for (const [key, route] of [
        ["new", "/projects/new"],
        ["client", `/clients/${role === "print" ? "CG-CLIENT-01" : client}`],
        ["company", "/settings"],
        ["template", "/settings/template"],
        ["orders", "/projects"],
        ["quotes", "/quotes"],
        ["prices", "/quotes/prices"],
        ["clients", "/clients"],
      ]) {
        await page.goto(`${origin}/zh-TW${route}`);
        await page.locator("h1").waitFor();
        const defects = await page.evaluate(() => {
          const minimum = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--control-default"),
          );
          const radius = parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue("--radius-control"),
          );
          return [
            ...document.querySelectorAll(
              'main input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), main select, main textarea',
            ),
          ]
            .filter((n) => n.getBoundingClientRect().height > 0)
            .filter(
              (n) =>
                n.getBoundingClientRect().height < minimum ||
                parseFloat(getComputedStyle(n).borderTopLeftRadius) < radius,
            )
            .map((n) => ({
              name: n.getAttribute("name"),
              label: n.closest("label")?.textContent,
              minHeight: getComputedStyle(n).minHeight,
              html: n.outerHTML.slice(0, 300),
              id: n.id,
              height: n.getBoundingClientRect().height,
              radius: getComputedStyle(n).borderTopLeftRadius,
            }));
        });
        if (["new", "client", "company", "template"].includes(key!))
          expect(defects, `${role} ${route} ${width}`).toEqual([]);
        const labels = await page.locator("main label").allTextContents();
        for (const label of labels)
          expect(label).not.toMatch(/(?:（選填）.*){2}|(?:\(optional\).*){2}/);
        if (["orders", "prices", "clients"].includes(key!)) {
          const input = page.locator('form[method="get"] input[name="search"]');
          expect(await input.getAttribute("placeholder")).toBeTruthy();
          const inputBox = await input.boundingBox();
          const buttonBox = await page
            .locator('form[method="get"] button[type="submit"]')
            .boundingBox();
          expect(inputBox).not.toBeNull();
          expect(buttonBox).not.toBeNull();
          expect(Math.abs(inputBox!.y - buttonBox!.y)).toBeLessThanOrEqual(1);
          expect(await input.locator("..").locator('svg[aria-hidden="true"]').count()).toBe(1);
          expect(await input.locator("..").locator("label").getAttribute("class")).toContain(
            "srOnly",
          );
        }
        if (capture && ["client", "orders", "quotes", "prices", "clients"].includes(key!))
          await page.screenshot({
            path: `${roundDirectory}/${role}-${key}-${width}.png`,
            fullPage: true,
          });
      }
    }
    await context.close();
  }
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
      ...(role === "print" ? [`/projects/${job}/ticket`] : [`/projects/${job}/actions`]),
      "/quotes",
      "/settings",
      ...(role === "print" ? [] : [`/projects/${job}/compare`]),
    ];
    try {
      for (const width of [1920, 1440, 390]) {
        const tabPositions: { title: string; tabs: number; ask: number }[] = [];
        await page.setViewportSize({ width, height: 1080 });
        const routes =
          width === 1440
            ? aligned.filter((p) => p.startsWith(`/projects/${job}`)).map((p) => `/{locale}${p}`)
            : role === "owner"
              ? Object.values(pageRoutes).flat()
              : aligned.map((p) => `/{locale}${p}`);
        for (const [index, template] of routes.entries()) {
          const path = template.replace("{locale}", "zh-TW").replace("{client}", client);
          const response = await page.goto(`${origin}${path}`);
          await page.locator("h1").waitFor();
          await page.evaluate(() => document.fonts.ready);
          const searchField = page.locator('[class*="searchField"]');
          if (await searchField.count()) {
            const input = await searchField.locator("input").boundingBox();
            const icon = await searchField.locator("svg").boundingBox();
            expect(input).not.toBeNull();
            expect(icon).not.toBeNull();
            expect(icon!.x).toBeGreaterThanOrEqual(input!.x);
            expect(icon!.x + icon!.width).toBeLessThanOrEqual(input!.x + input!.width);
            expect(icon!.y).toBeGreaterThanOrEqual(input!.y);
            expect(icon!.y + icon!.height).toBeLessThanOrEqual(input!.y + input!.height);
          }
          const metrics = await page.evaluate(() => {
            const title = document.querySelector("main h1"),
              header = title?.closest("header"),
              nav = header?.nextElementSibling;
            const tabs = nav?.tagName === "NAV" ? nav : null;
            let block = tabs
              ? tabs.parentElement?.className.includes("recordFrame")
                ? tabs.parentElement.nextElementSibling
                : tabs.nextElementSibling
              : header?.nextElementSibling;
            while (block && block.getBoundingClientRect().height === 0)
              block = block.nextElementSibling;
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
              titleText: title?.textContent,
              h1Count: document.querySelectorAll("main h1").length,
              tabsTop: tabs?.getBoundingClientRect().top,
              askTop: header
                ?.querySelector('[class*="jobHeaderActions"] button[aria-expanded]')
                ?.getBoundingClientRect().top,
              headingGaps: [...document.querySelectorAll('[class*="sectionHeading"]')]
                .filter(
                  (n) =>
                    n.nextElementSibling &&
                    n.getBoundingClientRect().height > 0 &&
                    n.nextElementSibling.getBoundingClientRect().height > 0,
                )
                .map((n) => ({
                  heading: n.textContent,
                  gap:
                    n.nextElementSibling!.getBoundingClientRect().top -
                    n.getBoundingClientRect().bottom,
                })),
              tabsWidth: tabs?.getBoundingClientRect().width,
              mainWidth: (() => {
                const main = document.querySelector("main")!;
                const css = getComputedStyle(main);
                return (
                  main.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
                );
              })(),
              formColumns: [...document.querySelectorAll('[class*="formGrid"]')]
                .filter((n) => n.getBoundingClientRect().height > 0)
                .map((n) => getComputedStyle(n).gridTemplateColumns.split(" ").length),
              priceScroll: location.pathname.endsWith("/quotes/prices")
                ? [...document.querySelectorAll('[role="region"]')].some(
                    (n) => n.scrollWidth > n.clientWidth,
                  )
                : false,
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
          for (const columns of metrics.formColumns) expect(columns).toBe(width >= 720 ? 2 : 1);
          if (width === 390) expect(metrics.priceScroll, `${path} prices scroll`).toBe(false);
          if (
            width === 1920 &&
            aligned.some((p) => path === `/zh-TW${p}`) &&
            response?.status() === 200
          ) {
            expect(metrics.headerBeforeTabs).toBe(true);
            if (metrics.ask !== undefined)
              expect(Math.abs(metrics.ask - metrics.title!), path).toBeLessThanOrEqual(1);
            if (metrics.tabs !== undefined)
              expect(Math.abs(metrics.tabs - metrics.title!)).toBeLessThanOrEqual(1);
            if (metrics.block !== undefined)
              expect(
                Math.abs(metrics.block - metrics.title!),
                `${path}: first content block`,
              ).toBeLessThanOrEqual(1);
          }
          if (metrics.tabsWidth !== undefined && path.startsWith(`/zh-TW/projects/${job}`))
            expect(
              Math.abs(metrics.tabsWidth - metrics.mainWidth),
              `${path} tab rule`,
            ).toBeLessThanOrEqual(1);
          expect(metrics.h1Count, path).toBe(1);
          for (const spacing of metrics.headingGaps)
            expect(
              Math.abs(spacing.gap - 12),
              `${path}: ${spacing.heading}: ${spacing.gap}`,
            ).toBeLessThanOrEqual(1);
          if (
            path.startsWith(`/zh-TW/projects/${job}`) &&
            metrics.tabsTop !== undefined &&
            metrics.askTop !== undefined
          )
            tabPositions.push({
              title: metrics.titleText!,
              tabs: metrics.tabsTop,
              ask: metrics.askTop,
            });
          if (path === `/zh-TW/projects/${job}/compare` && width >= 1440) {
            const tabRow = page.locator('header[class*="tabHeader"]:visible').first();
            await tabRow.waitFor({ state: "visible" });
            const heading = await tabRow.locator("h2").boundingBox();
            const action = await tabRow.locator('button[type="submit"]').boundingBox();
            expect(heading).not.toBeNull();
            expect(action).not.toBeNull();
            expect(action!.x).toBeGreaterThan(heading!.x + heading!.width);
            expect(Math.abs(action!.y - heading!.y)).toBeLessThanOrEqual(1);
          }
          if (path === `/zh-TW/projects/${job}` && role === "print") {
            const widths = await page.evaluate(() => ({
              artwork: document
                .querySelector('[aria-labelledby="artwork-title"]')!
                .getBoundingClientRect().width,
              amount: document.querySelector("#commercial-position")!.getBoundingClientRect().width,
              forms: [...document.querySelectorAll('[aria-labelledby="artwork-title"] form')].map(
                (n) => n.getBoundingClientRect().width,
              ),
            }));
            expect(Math.abs(widths.artwork - widths.amount)).toBeLessThanOrEqual(1);
            for (const size of widths.forms) expect(size).toBeLessThanOrEqual(720);
          }
          if (path === "/zh-TW/projects") {
            const sheet = page
              .locator('form[role="search"]')
              .locator('xpath=ancestor::div[contains(@class,"panelBody")][1]');
            expect(await sheet.locator("nav").count()).toBe(1);
            expect(await sheet.locator('form[method="get"]').count()).toBe(1);
          }
          if (path === "/zh-TW/projects/new")
            expect(await page.locator('main a[href="/zh-TW/projects"]').count()).toBe(1);
          if (path === "/zh-TW/decisions") {
            expect(await page.locator('main header a[href="/zh-TW"]').count()).toBe(1);
            expect(await page.locator("main").innerText()).not.toContain("← 返回首頁");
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
        if (width === 1440 || width === 390) {
          expect(tabPositions.length).toBeGreaterThanOrEqual(role === "print" ? 3 : 4);
          for (const item of tabPositions) {
            expect(item.title).toBe(tabPositions[0]!.title);
            expect(Math.abs(item.tabs - tabPositions[0]!.tabs)).toBeLessThanOrEqual(1);
            expect(Math.abs(item.ask - tabPositions[0]!.ask)).toBeLessThanOrEqual(1);
          }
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
        const ask = page.getByRole("button", { name: "Ask about this order", exact: true });
        if ((await ask.getAttribute("aria-expanded")) === "false") await ask.click();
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
  const enhanced = await browser.newContext();
  const [enhancedName, ...enhancedValue] = cookies.owner.split("=");
  await enhanced.addCookies([
    {
      name: enhancedName!,
      value: enhancedValue.join("="),
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  const enhancedPage = await enhanced.newPage();
  await enhancedPage.goto(`${origin}/en/quotes`);
  await enhancedPage.locator('form[data-enhanced="true"]').waitFor();
  expect(await enhancedPage.locator("[data-filter-submit]").isVisible()).toBe(false);
  const selectStatus = async (value: string) => {
    await Promise.all([
      enhancedPage.waitForURL((url) =>
        value ? url.searchParams.get("status") === value : !url.searchParams.has("status"),
      ),
      enhancedPage.locator('select[name="status"]').selectOption(value),
    ]);
    await enhancedPage
      .locator(
        `form[data-enhanced="true"] select[name="status"] option[value="${value}"][selected]`,
      )
      .waitFor({ state: "attached" });
    await expect.poll(() => enhancedPage.locator('select[name="status"]').inputValue()).toBe(value);
  };
  await selectStatus("ISSUED");
  await selectStatus("ACCEPTED");
  await enhancedPage.goBack();
  await enhancedPage.waitForURL((url) => url.searchParams.get("status") === "ISSUED");
  await expect
    .poll(() => enhancedPage.locator('select[name="status"]').inputValue())
    .toBe("ISSUED");
  await enhancedPage.goForward();
  await enhancedPage.waitForURL((url) => url.searchParams.get("status") === "ACCEPTED");
  await expect
    .poll(() => enhancedPage.locator('select[name="status"]').inputValue())
    .toBe("ACCEPTED");
  await selectStatus("");
  await enhanced.close();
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
    if (path === "/quotes") {
      await page.locator('select[name="status"]').selectOption("");
      await Promise.all([
        page.waitForURL((url) => url.pathname === "/en/quotes" && !url.searchParams.has("status")),
        page.locator('form[method="get"] button[type="submit"]').click(),
      ]);
    }
  }
  await nojs.close();
  // Withdraw only after all read-only checks of the approved fixture.
  const approval = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const [printName, ...printValue] = cookies.print.split("=");
  await approval.context().addCookies([
    {
      name: printName!,
      value: printValue.join("="),
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await approval.goto(`${origin}/en/projects/CG-ORDER-001`);
  const approved = approval
    .locator('[aria-labelledby="artwork-title"] li')
    .filter({ hasText: "synthetic-v2.pdf" });
  await approved.getByRole("button", { name: "Remove approval" }).click();
  const prompt = approval.getByRole("dialog");
  await prompt.getByLabel("Reason").fill("Synthetic approval withdrawn");
  await prompt.getByRole("button", { name: "Remove approval" }).click();
  await approved.getByText("Awaiting approval").waitFor();
  await approval.close();
  if (capture) await writeFile(`${directory}/index.json`, JSON.stringify(evidence, null, 2) + "\n");
}
