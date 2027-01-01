import type { Browser, Page } from "playwright";
import { expect } from "vitest";

// The server HTML stays usable while external scripts are held. Release them
// explicitly after the edit so the test cannot pass by winning a timing race.
async function beforeEnhancement(page: Page, url: string, edit: () => Promise<void>) {
  let release!: () => void;
  const scripts = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") await scripts;
    await route.continue();
  });
  try {
    await page.goto(url, { waitUntil: "commit" });
    await page.locator('form[data-enhanced="false"]').waitFor();
    await edit();
  } finally {
    release();
  }
  await page.locator('form[data-enhanced="true"]').waitFor();
}

export async function listFilterLoading(
  browser: Browser,
  origin: string,
  cookies: { owner: string; print: string },
) {
  for (const path of [
    "/clients",
    "/projects",
    "/quotes/prices",
    "/quotes",
    "/projects?group=inquiry",
  ]) {
    const page = await browser.newPage();
    const [name, ...value] = (path.startsWith("/projects") ? cookies.print : cookies.owner).split(
      "=",
    );
    await page.context().addCookies([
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
    const base = origin + "/en" + path;
    try {
      if (path === "/quotes") {
        const status = page.locator("select[name=status]");
        const rows = page.locator("main tbody tr");
        await page.goto(base);
        const all = await rows.allInnerTexts();
        expect(all.length).toBeGreaterThan(0);
        // Simulate a stale browser-restored value with no user input event.
        await beforeEnhancement(page, base + "?status=ISSUED", async () => {
          await status.evaluate((select: HTMLSelectElement) => {
            select.value = "ACCEPTED";
          });
        });
        expect(await status.inputValue()).toBe("ISSUED");
        expect(page.url()).toBe(base + "?status=ISSUED");
        let submissions = 0;
        page.on("request", (request) => {
          if (
            request.isNavigationRequest() &&
            new URL(request.url()).pathname === "/en/quotes" &&
            !new URL(request.url()).search
          )
            submissions++;
        });
        await beforeEnhancement(page, base + "?status=ACCEPTED", async () => {
          expect(await status.inputValue()).toBe("ACCEPTED");
          expect(await rows.count()).toBeLessThan(all.length);
          // Hydration may intercept input at the document before it reaches the form.
          await page.evaluate(() =>
            document.addEventListener("input", (event) => event.stopPropagation(), {
              capture: true,
              once: true,
            }),
          );
          await status.selectOption("");
        });
        await page.waitForURL(base);
        await page.locator('form[data-enhanced="true"]').waitFor();
        expect(await status.inputValue()).toBe("");
        expect(await rows.allInnerTexts()).toEqual(all);
        expect(submissions).toBe(1);
      } else if (path.includes("?group")) {
        // Orders use real stage links, including before hydration.
        const link = page.locator('form a[href="/en/projects"]');
        await beforeEnhancement(page, base, async () => {
          expect(await page.locator("main tbody").innerText()).not.toContain("CG-ORDER-002");
          await link.click({ noWaitAfter: true });
          await page.waitForURL(origin + "/en/projects", { waitUntil: "commit" });
        });
        expect(await link.getAttribute("aria-current")).toBe("page");
        expect(await page.locator("main tbody").innerText()).toContain("CG-ORDER-002");
      } else {
        const input = page.locator("input[name=search]");
        await beforeEnhancement(page, base + "?search=old", async () => {
          await input.fill("early text");
          await input.press("Tab");
        });
        await page.waitForLoadState("load");
        expect(await input.inputValue()).toBe("early text");
        expect(page.url()).toBe(base + "?search=old");
        await input.press("Enter");
        await page.waitForURL((url) => url.searchParams.get("search") === "early text");
        await page.goBack();
        await page.locator('form[data-enhanced="true"]').waitFor();
        expect(await input.inputValue()).toBe("old");
      }
    } finally {
      await page.close();
    }
  }
}
