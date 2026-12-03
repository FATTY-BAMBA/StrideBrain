import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { chromium } from "playwright";
import { Client } from "pg";
import { createRun, cleanupRun, databaseUrl } from "../database/lifecycle.ts";
const evidence = join(process.cwd(), "foundry/tasks/SB-092/evidence");
mkdirSync(evidence, { recursive: true });
const directory = mkdtempSync(join(tmpdir(), "sb092-capture-")),
  statePath = join(directory, "private.json");
let run, child, browser, sql;
const checks = [],
  images = [],
  errors = [];
try {
  run = await createRun(process.env.DATABASE_URL);
  writeFileSync(statePath, JSON.stringify({ run }), { mode: 0o600 });
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  child = spawn(
    process.execPath,
    ["tests/projects/capture-projects-server.mjs", statePath, String(port)],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "ignore", "pipe", "ipc"],
    },
  );
  child.stderr.on("data", (data) => process.stderr.write(data));
  await Promise.race([
    once(child, "message"),
    new Promise((_, reject) =>
      setTimeout(() => reject(Error("LOCAL_SERVER_TIMEOUT")), 60000).unref(),
    ),
  ]);
  const { tokens } = JSON.parse(readFileSync(statePath, "utf8"));
  sql = new Client({ connectionString: databaseUrl(run, run.template) });
  await sql.connect();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const context = async (role, width, scale = 1) => {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 1000 },
      deviceScaleFactor: scale,
    });
    await context.addCookies([
      {
        name: "__Host-stridebrain_demo_session",
        value: tokens[role],
        domain: "127.0.0.1",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    return context;
  };
  const settle = async (page) => {
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
  };
  const screenshot = async (page, name, width) => {
    await settle(page);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      `${name}: page overflow`,
    );
    const root = page.getByRole("heading", { level: 1 }).locator("xpath=../../..");
    assert.doesNotMatch(await root.innerText(), /NT\$|TWD\s*[0-9]/, `${name}: amounts`);
    if (width !== 390 && (await root.locator('input[name="search"]').count()))
      assert.ok(
        (await root.locator('input[name="search"]').boundingBox()).width <= 320.5,
        `${name}: search width`,
      );
    if (width === 390) {
      const search = root.getByRole("search");
      if (await search.count()) {
        const field = await search.locator('input[name="search"]').boundingBox();
        const button = await search.locator('button[type="submit"]').boundingBox();
        const bounds = await search.boundingBox();
        assert.ok(Math.abs(field.y - button.y) < 0.5, `${name}: search must share one row`);
        assert.ok(Math.abs(field.height - 44) < 0.5, `${name}: search field height`);
        assert.ok(Math.abs(button.height - 44) < 0.5, `${name}: search button height`);
        assert.ok(Math.abs(field.x - bounds.x) < 0.5, `${name}: field fills remaining width`);
        assert.ok(
          Math.abs(button.x + button.width - bounds.x - bounds.width) < 0.5,
          `${name}: button aligns to row end`,
        );
        assert.ok(field.x + field.width < button.x, `${name}: search controls must not overlap`);
      }
      for (const control of await root
        .locator('a,button,input:not([type="hidden"]),select')
        .all()) {
        if (!(await control.isVisible())) continue;
        const box = await control.boundingBox();
        assert.ok(
          box.height >= 43.5,
          `${name}: short control ${await control.innerText()} ${box.height}`,
        );
      }
      for (const table of await root.locator("table").all())
        assert.ok((await table.boundingBox()).width <= width, `${name}: table overflow`);
    }
    const table = root.locator("table");
    if (await table.count()) {
      const bounds = await table.boundingBox();
      assert.ok(
        bounds.x + bounds.width <= (await page.viewportSize()).width + 0.5,
        `${name}: table clipped`,
      );
      const tree = await table.ariaSnapshot();
      assert.match(tree, /columnheader/);
      assert.match(tree, /rowheader/);
      if (name.includes("open"))
        writeFileSync(join(evidence, `${name}-accessibility.txt`), tree + "\n");
    }
    const path = `${name}.png`;
    await page.screenshot({ path: join(evidence, path), fullPage: true });
    images.push(path);
    checks.push({ state: name, overflow: false, amounts: false, controls44: width === 390 });
  };
  for (const locale of ["en", "zh-TW"])
    for (const width of [1440, 390]) {
      const c = await context("owner", width),
        page = await c.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      const base = `/${locale}/projects`,
        name = (state) => `${locale}-${state}-${width}`;
      const go = async (suffix) => {
        await page.goto(origin + base + suffix);
        await settle(page);
      };
      await sql.query(
        "UPDATE \"Project\" SET stage='DESIGN' WHERE \"businessKey\"='PRJ-ACTIVE-001'",
      );
      await go("");
      await screenshot(page, name("open"), width);
      const row = () =>
        page.locator("tr").filter({ has: page.locator(`a[href="${base}/PRJ-ACTIVE-001"]`) });
      const trigger = () => row().getByRole("button");
      await trigger().focus();
      await page.keyboard.press("Enter");
      const form = () =>
        page
          .locator("form")
          .filter({ has: page.locator('input[name="businessKey"][value="PRJ-ACTIVE-001"]') });
      assert.equal(await form().locator('button[type="submit"]').isDisabled(), true);
      assert.equal(await form().locator("select option").count(), 4);
      await screenshot(page, name("panel"), width);
      await trigger().focus();
      await page.keyboard.press("Escape");
      assert.equal(await form().count(), 0);
      assert.equal(await trigger().evaluate((node) => node === document.activeElement), true);
      await page.keyboard.press("Enter");
      await form().locator("select").focus();
      await page.keyboard.press("Escape");
      assert.equal(await trigger().evaluate((node) => node === document.activeElement), true);
      await page.keyboard.press("Enter");
      await form().locator("select").selectOption("QUOTE_REVIEW");
      const before = (await sql.query('SELECT count(*)::int n FROM "AuditEvent"')).rows[0].n;
      await form().locator('button[type="submit"]').focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(
        ({ base, label }) =>
          document
            .querySelector(`a[href="${base}/PRJ-ACTIVE-001"]`)
            ?.closest("tr")
            ?.querySelector("button")?.textContent === label,
        { base, label: locale === "en" ? "Quote" : "報價" },
      );
      await screenshot(page, name("saved"), width);
      assert.equal(
        (await sql.query('SELECT stage FROM "Project" WHERE "businessKey"=\'PRJ-ACTIVE-001\''))
          .rows[0].stage,
        "QUOTE_REVIEW",
      );
      assert.equal(
        (await sql.query('SELECT count(*)::int n FROM "AuditEvent"')).rows[0].n,
        before + 1,
      );
      assert.equal(await trigger().evaluate((node) => node === document.activeElement), true);
      await go("?group=quote");
      await trigger().click();
      await form().locator("select").selectOption("DISCOVERY");
      await form().locator('button[type="submit"]').click();
      await row().waitFor({ state: "detached" });
      await settle(page);
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute("tabindex")),
        "-1",
      );
      await screenshot(page, name("saved-left-filter"), width);
      await go("?group=inquiry");
      await trigger().click();
      await sql.query(`UPDATE "Project" SET stage='DESIGN' WHERE "businessKey"='PRJ-ACTIVE-001'`);
      await form().locator("select").selectOption("QUOTE_REVIEW");
      await form().locator('button[type="submit"]').click();
      await form().getByRole("alert").waitFor();
      await screenshot(page, name("conflict"), width);
      await form()
        .getByRole("button", { name: locale === "en" ? "Cancel" : "取消", exact: true })
        .click();
      assert.equal(await trigger().evaluate((node) => node === document.activeElement), true);
      await go("?group=closed");
      assert.equal(await page.locator("button[aria-expanded]").count(), 0);
      assert.match(await page.locator("tbody").innerText(), /2026-02-10/);
      await screenshot(page, name("closed"), width);
      const changed = (
        await sql.query(
          `SELECT id,stage FROM "Project" WHERE "organizationId"='org_horizon' AND stage IN ('APPROVED','PROCUREMENT')`,
        )
      ).rows;
      await sql.query(`UPDATE "Project" SET stage='CONSTRUCTION' WHERE id=ANY($1::text[])`, [
        changed.map((row) => row.id),
      ]);
      await go("?group=confirmed");
      await screenshot(page, name("empty-filter"), width);
      for (const { id, stage } of changed)
        await sql.query(`UPDATE "Project" SET stage=$2::"ProjectStage" WHERE id=$1`, [id, stage]);
      await go("?search=PRJ-ACTIVE-001&group=closed");
      assert.equal(
        await page
          .getByRole("navigation", {
            name: locale === "en" ? "Filter by stage" : "依階段篩選",
            exact: true,
          })
          .locator('[aria-current="page"]')
          .count(),
        0,
      );
      await screenshot(page, name("search-hit"), width);
      await go("?search=No-such-job");
      await screenshot(page, name("search-miss"), width);
      const hidden = (
        await sql.query(
          `UPDATE "Project" SET "deletedAt"=now() WHERE "organizationId"='org_horizon' AND "deletedAt" IS NULL RETURNING id`,
        )
      ).rows;
      await go("");
      await screenshot(page, name("no-jobs"), width);
      assert.equal(await page.getByRole("search").count(), 0);
      const emptyViewer = await context("viewer", width),
        emptyPage = await emptyViewer.newPage();
      await emptyPage.goto(origin + base);
      await screenshot(emptyPage, name("no-jobs-viewer"), width);
      await emptyViewer.close();
      await sql.query(`UPDATE "Project" SET "deletedAt"=NULL WHERE id=ANY($1::text[])`, [
        hidden.map((row) => row.id),
      ]);
      await c.close();
      for (const role of ["viewer", "manager"]) {
        const rc = await context(role, width),
          rp = await rc.newPage();
        rp.on("pageerror", (e) => errors.push(e.message));
        await rp.goto(origin + base);
        await settle(rp);
        if (role === "viewer") assert.equal(await rp.locator("button[aria-expanded]").count(), 0);
        await screenshot(rp, `${locale}-${role}-${width}`, width);
        await rc.close();
      }
      checks.push({
        locale,
        width,
        keyboardOpenEscape: true,
        saveAudited: true,
        focusAfterSave: true,
        filteredOutNoticeFocus: true,
      });
    }
  for (const locale of ["en", "zh-TW"]) {
    const c = await context("owner", 720, 2),
      p = await c.newPage();
    await p.goto(origin + `/${locale}/projects`);
    await screenshot(p, `${locale}-zoom-200`, 720);
    await c.close();
    const nojs = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 1000 },
    });
    await nojs.addCookies([
      {
        name: "__Host-stridebrain_demo_session",
        value: tokens.owner,
        domain: "127.0.0.1",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await nojs.newPage();
    await page.goto(origin + `/${locale}/projects?group=closed`);
    await page.locator('input[name="search"]').fill("PRJ-ACTIVE-001");
    await page.locator('form[role="search"] button').click();
    await page.waitForURL(/search=PRJ-ACTIVE-001/);
    assert.equal(await page.locator(`a[href="/${locale}/projects/PRJ-ACTIVE-001"]`).count(), 1);
    await page
      .getByRole("navigation", {
        name: locale === "en" ? "Filter by stage" : "依階段篩選",
        exact: true,
      })
      .locator(`a[href="/${locale}/projects"]`)
      .click();
    await page.waitForURL(origin + `/${locale}/projects`);
    await sql.query(
      `INSERT INTO "Project" SELECT (jsonb_populate_record(NULL::"Project",to_jsonb(p)||jsonb_build_object('id','sb092_page_'||n,'businessKey','SB092-PAGE-'||n,'nameEn','Synthetic paging job '||n,'nameZhTw','合成分頁專案'||n))).* FROM "Project" p CROSS JOIN generate_series(1,60) n WHERE p."businessKey"='PRJ-ACTIVE-001'`,
    );
    await page.reload();
    await page.locator(`a[href="/${locale}/projects?page=2"]`).click();
    await page.waitForURL(/page=2/);
    assert.ok((await page.locator("tbody tr").count()) > 0);
    await page.locator(`a[href="/${locale}/projects?page=1"]`).click();
    await page.waitForURL(/page=1/);
    assert.equal(await page.locator("tbody tr").count(), 50);
    await sql.query(`DELETE FROM "Project" WHERE id LIKE 'sb092_page_%'`);
    checks.push({
      locale,
      nativeSearchWithoutJavaScript: true,
      nativeFiltersWithoutJavaScript: true,
      nativePagingWithoutJavaScript: true,
    });
    await nojs.close();
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    join(evidence, "browser-checks.json"),
    JSON.stringify(
      {
        checks,
        images,
        pageErrors: errors,
        zoomMethod: "720 CSS px at device scale 2: 1440-pixel evidence of the 200% layout viewport",
        paidCalls: 0,
        hostedWork: false,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`LOCAL_BROWSER_CHECKS ${checks.length}; SCREENSHOTS ${images.length}`);
} finally {
  await browser?.close();
  child?.kill("SIGTERM");
  if (child && child.exitCode === null)
    await Promise.race([once(child, "exit"), new Promise((r) => setTimeout(r, 5000))]);
  await sql?.end();
  if (run) await cleanupRun(run);
  rmSync(directory, { recursive: true, force: true });
}
