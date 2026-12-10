import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";
import { expect } from "vitest";
import { getPrismaClient } from "../database/owner-prisma";

/** Local mail transport only: the real route, OTP hash, session and invitation claim still run. */
export async function localSignInMail() {
  const directory = await mkdtemp(join(tmpdir(), "sb-sign-in-"));
  const mailbox = join(directory, "mail.json");
  const preload = join(directory, "mail.mjs");
  await writeFile(
    preload,
    `
import { writeFile } from 'node:fs/promises';
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url === 'https://api.resend.com/emails') {
    const message = JSON.parse(init.body);
    if (!message.to.endsWith('@example.invalid')) throw Error('SYNTHETIC_MAIL_ONLY');
    await writeFile(${JSON.stringify(mailbox)}, JSON.stringify(message), { mode: 0o600 });
    return Response.json({ id: 'local-synthetic-mail' });
  }
  if (/^https?:/.test(url) && !['localhost', '127.0.0.1'].includes(new URL(url).hostname))
    throw Error('LOCAL_BROWSER_TEST_NO_EXTERNAL_NETWORK');
  return original(input, init);
};
`,
  );
  return {
    nodeOptions: `--import=${pathToFileURL(preload).href}`,
    async code() {
      let code = "";
      await expect
        .poll(async () => {
          const message = JSON.parse(await readFile(mailbox, "utf8").catch(() => "{}"));
          code = /\b\d{6}\b/.exec(message.text ?? "")?.[0] ?? "";
          return code;
        })
        .toMatch(/^\d{6}$/);
      return code;
    },
    clear: () => rm(mailbox, { force: true }),
    close: () => rm(directory, { recursive: true, force: true }),
  };
}

export async function realShellBrowser(
  origin: string,
  mail: Awaited<ReturnType<typeof localSignInMail>>,
  serverOutput: () => string,
) {
  const db = getPrismaClient();
  const email = "shell-owner@example.invalid";
  await db.person.update({ where: { id: "person_chengguang_owner" }, data: { email } });
  await db.membership.update({
    where: { id: "membership_chengguang_owner" },
    data: { invitationStatus: "INVITED" },
  });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors: string[] = [];
  let releaseScripts = () => {};
  let heldScript: Promise<void> = Promise.resolve();
  const navigationRequests: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) navigationRequests.push(request.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const screenshotDirectory = "foundry/tasks/SB-105/evidence";
  await mkdir(screenshotDirectory, { recursive: true });
  async function shell(company: string, person: string, noun: string) {
    const sidebar = page.locator("aside");
    await sidebar.getByText(company, { exact: true }).waitFor();
    await sidebar.getByText(person, { exact: true }).waitFor();
    for (const name of [noun, "客戶", "設定"])
      expect(await sidebar.getByRole("link", { name, exact: true }).isVisible()).toBe(true);
    expect(await sidebar.getByRole("button", { name: "登出", exact: true }).isVisible()).toBe(true);
  }
  async function signedOut(target: Page) {
    await target.locator("#sign-in-email").waitFor();
    expect(await target.locator("aside").count()).toBe(0);
    for (const name of ["客戶", "設定", "訂單"])
      expect(await target.getByRole("link", { name, exact: true }).count()).toBe(0);
    expect(await target.getByRole("button", { name: "登出", exact: true }).count()).toBe(0);
    expect(await target.getByText("林雅婷", { exact: true }).count()).toBe(0);
  }
  async function login(early = false) {
    // Advance only the isolated fixture cooldown between separate login sessions.
    await db.signInCounter.updateMany({ data: { shortStartedAt: new Date(0) } });
    await mail.clear();
    await page.locator("#sign-in-email").fill(email);
    const send = page.locator("form").getByRole("button", { name: "寄送驗證碼", exact: true });
    if (early) {
      await heldScript;
      const before = page.url();
      expect(await send.isDisabled()).toBe(true);
      // A physical early press and Enter must not cause a native GET submission.
      const box = await send.boundingBox();
      if (!box) throw Error("SEND_BUTTON_NOT_VISIBLE");
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.locator("#sign-in-email").press("Enter");
      const clickWhenAvailable = send.click();
      releaseScripts();
      await clickWhenAvailable;
      expect(page.url()).toBe(before);
      expect(navigationRequests.some((url) => url.endsWith("/sign-in?"))).toBe(false);
    } else await send.click();
    await page.locator("#sign-in-code").waitFor();
    expect(await page.getByText(email, { exact: true }).isVisible()).toBe(true);
    if (early)
      await page.screenshot({
        path: `${screenshotDirectory}/early-interaction-code.png`,
        fullPage: true,
        caret: "initial",
      });
    await page.locator("#sign-in-code").fill(await mail.code());
  }
  try {
    // Start with a genuinely anonymous server layout. No cookie injection or page.reload.
    await page.goto(`${origin}/zh-TW/sign-in?returnTo=%2Fzh-TW`);
    await signedOut(page);
    await login();
    await page.waitForURL(`${origin}/zh-TW`);
    const firm = await db.organization.findUniqueOrThrow({ where: { id: "org_chengguang" } });
    await shell(firm.nameZhTw, "林雅婷", "訂單");
    expect(
      (await db.membership.findUniqueOrThrow({ where: { id: "membership_chengguang_owner" } }))
        .invitationStatus,
    ).toBe("JOINED");
    await page.screenshot({
      path: `${screenshotDirectory}/email-code-shell.png`,
      fullPage: true,
      caret: "initial",
    });

    // Hold the next document's scripts until after typing and pressing Send.
    // This reproduces the slow-phone/CI hydration window without sleeps or retries.
    let markHeld = () => {};
    heldScript = new Promise<void>((resolve) => {
      markHeld = resolve;
    });
    const scriptGate = new Promise<void>((resolve) => {
      releaseScripts = resolve;
    });
    await page.route("**/_next/static/**", async (route) => {
      if (route.request().resourceType() === "script") {
        markHeld();
        await scriptGate;
      }
      await route.continue().catch(() => {});
    });
    // A second invitation is claimed at the next email-code sign-in.
    await db.person.update({ where: { id: "person_horizon_admin" }, data: { email } });
    await db.membership.update({
      where: { id: "membership_horizon_admin" },
      data: { invitationStatus: "INVITED" },
    });
    await page.locator("aside").getByRole("button", { name: "登出", exact: true }).click();
    await signedOut(page);
    await login(true);
    await page.waitForURL(/\/choose-firm/);
    const horizon = await db.organization.findUniqueOrThrow({ where: { id: "org_horizon" } });
    const person = await db.person.findUniqueOrThrow({ where: { id: "person_horizon_admin" } });
    await page.getByRole("button", { name: new RegExp(horizon.nameZhTw) }).click();
    await page.waitForURL(`${origin}/zh-TW`);
    await shell(horizon.nameZhTw, person.nameZhTw, "專案");
    await page.locator("aside").getByRole("link", { name: "切換公司", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(firm.nameZhTw) }).click();
    await shell(firm.nameZhTw, "林雅婷", "訂單");
    await page.screenshot({
      path: `${screenshotDirectory}/switched-company-shell.png`,
      fullPage: true,
      caret: "initial",
    });
    await page.locator("aside").getByRole("button", { name: "登出", exact: true }).click();
    await page.waitForURL(`${origin}/zh-TW/sign-in`);
    await signedOut(page);
    await page.screenshot({
      path: `${screenshotDirectory}/signed-out.png`,
      fullPage: true,
      caret: "initial",
    });

    await login();
    await page.waitForURL(/\/choose-firm/);
    await page.getByRole("button", { name: new RegExp(firm.nameZhTw) }).click();
    await shell(firm.nameZhTw, "林雅婷", "訂單");
    await db.membership.updateMany({
      where: { id: { in: ["membership_chengguang_owner", "membership_horizon_admin"] } },
      data: { active: false },
    });
    // Actual soft page navigation must hide the cached workspace on access revocation.
    await page.locator("aside").getByRole("link", { name: "訂單", exact: true }).click();
    await page.waitForURL(/\/no-access/);
    expect(await page.locator("aside").count()).toBe(0);
    expect(await page.getByRole("link", { name: "設定", exact: true }).count()).toBe(0);
    expect(errors).toEqual([]);
  } catch (error) {
    const directory = "test-results/sign-in";
    await mkdir(directory, { recursive: true });
    const diagnostic = {
      url: page.url(),
      notices: await page
        .locator('[role="alert"]:visible, [role="status"]:visible')
        .allTextContents(),
      error: String(error),
      serverOutput: serverOutput(),
    };
    await writeFile(`${directory}/failure.json`, JSON.stringify(diagnostic, null, 2));
    await page.screenshot({ path: `${directory}/failure.png`, fullPage: true, caret: "initial" });
    console.error("REAL_SIGN_IN_BROWSER_FAILURE", JSON.stringify(diagnostic));
    throw error;
  } finally {
    releaseScripts();
    await browser.close();
  }
}
