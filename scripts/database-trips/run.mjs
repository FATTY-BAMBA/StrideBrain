import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { createRun, cleanupRun } from "../../tests/database/lifecycle.ts";

/** Own disposable local database; production HTTP paths, restricted logins, no provider traffic. */
export async function countDatabaseTrips({ samples = 20, warmups = 5 } = {}) {
  const run = await createRun(process.env.DATABASE_URL);
  const directory = mkdtempSync(join(tmpdir(), "sb090-trips-"));
  const statePath = join(directory, "private.json");
  writeFileSync(statePath, JSON.stringify({ run }), { mode: 0o600 });
  let child, browser;
  try {
    const socket = createServer();
    socket.listen(0, "127.0.0.1");
    await once(socket, "listening");
    const port = socket.address().port;
    await new Promise((r) => socket.close(r));
    const origin = `http://localhost:${port}`;
    child = spawn(
      process.execPath,
      ["scripts/database-trips/server.mjs", statePath, String(port)],
      {
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          TMPDIR: process.env.TMPDIR,
          NODE_ENV: "production",
          NEXT_TELEMETRY_DISABLED: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    await new Promise((resolve, reject) => {
      let ready = false;
      const timer = setTimeout(() => reject(Error("TRIP_SERVER_START_TIMEOUT")), 60000);
      child.stdout.on("data", (chunk) => {
        if (chunk.toString().includes("TRIP_SERVER_READY")) {
          ready = true;
          clearTimeout(timer);
          resolve();
        }
      });
      child.once("error", () => {
        clearTimeout(timer);
        reject(Error("TRIP_SERVER_START_FAILED"));
      });
      child.once("exit", () => {
        clearTimeout(timer);
        if (!ready) reject(Error("TRIP_SERVER_EXITED"));
      });
    });
    // Child output is intentionally not copied to logs: no credentials, SQL or record values.
    child.stderr.resume();
    const { tokens } = JSON.parse(readFileSync(statePath, "utf8"));
    const rows = [];
    const snapshot = async () => {
      const r = await fetch(origin + "/__timing/read");
      if (!r.ok) throw Error("TRIP_COUNTER_NOT_IDLE");
      return r.json();
    };
    const reset = async () => {
      await snapshot();
      await fetch(origin + "/__timing/reset");
    };
    async function measure(name, work) {
      const counts = [],
        traces = [],
        ms = [];
      for (let i = 0; i < warmups + samples; i++) {
        const elapsed = await work(i, reset);
        const data = await snapshot();
        if (data.modelCalls !== (name === "Assistant" ? 2 : 0))
          throw Error("TRIP_MODEL_CALL_COUNT_CHANGED");
        if (i >= warmups) {
          counts.push(data.queries);
          traces.push(data.transactions);
          ms.push(elapsed);
        }
      }
      ms.sort((a, b) => a - b);
      rows.push({
        name,
        roundTrips: counts,
        transactions: traces,
        samples: ms,
        median: (ms[Math.floor((ms.length - 1) / 2)] + ms[Math.floor(ms.length / 2)]) / 2,
        p95: ms[Math.ceil(ms.length * 0.95) - 1],
      });
    }
    for (const [name, path] of Object.entries({
      Home: "/en",
      Projects: "/en/projects",
      Job: "/en/projects/PRJ-XINYI-026",
      Quote: "/en/projects/PRJ-XINYI-026/quote",
      People: "/en/settings/people",
    }))
      await measure(name, async (_i, reset) => {
        await reset();
        const start = performance.now();
        const r = await fetch(origin + path, {
          headers: { cookie: `__Host-stridebrain_demo_session=${tokens.owner}` },
        });
        await r.text();
        if (!r.ok) throw Error(`TRIP_PAGE_${name}_${r.status}`);
        return performance.now() - start;
      });
    browser = await chromium.launch({
      headless: true,
      ...(process.env.STRIDEBRAIN_TRIP_BROWSER_CHANNEL
        ? { channel: process.env.STRIDEBRAIN_TRIP_BROWSER_CHANNEL }
        : {}),
    });
    const context = await browser.newContext();
    await context.route("**/*", (r) =>
      r.request().url().startsWith(origin) ? r.continue() : r.abort(),
    );
    await context.addCookies([
      {
        name: "__Host-stridebrain_demo_session",
        value: tokens.owner,
        domain: "localhost",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await context.newPage();
    await page.goto(origin + "/en");
    await page.waitForLoadState("networkidle");
    await measure("Assistant", async (_i, reset) => {
      await page.locator("textarea").fill("What is the quote total for PRJ-XINYI-026?");
      await reset();
      const response = page.waitForResponse(
        (r) => r.request().method() === "POST" && r.url() === origin + "/en",
      );
      const start = performance.now();
      await page.getByRole("button", { name: "Ask", exact: true }).click();
      await (await response).finished();
      const elapsed = performance.now() - start;
      await page.getByRole("button", { name: "Clear conversation", exact: true }).click();
      return elapsed;
    });
    for (const name of ["Stage change and render", "Quote draft save and render"]) {
      const path = name.startsWith("Stage") ? "/en/projects" : "/en/projects/PRJ-TRIP-DRAFT/quote";
      await page.goto(origin + path);
      await page.waitForLoadState("networkidle");
      await measure(name, async (i, reset) => {
        let button;
        if (name.startsWith("Stage")) {
          const form = page
            .locator("form")
            .filter({ has: page.locator('input[name="businessKey"][value="PRJ-ACTIVE-001"]') });
          await form
            .locator('select[name="stage"]')
            .selectOption(i % 2 ? "DESIGN" : "QUOTE_REVIEW");
          button = form.getByRole("button", { name: "Save stage", exact: true });
        } else {
          const preview = page.waitForResponse(
            (r) => r.request().method() === "POST" && r.url().includes(path),
          );
          await page.getByLabel("Discount amount", { exact: true }).fill(String((i % 2) + 1));
          await (await preview).finished();
          button = page.getByRole("button", { name: "Save draft", exact: true });
        }
        await reset();
        const response = page.waitForResponse(
          (r) => r.request().method() === "POST" && r.url().includes(path),
        );
        const start = performance.now();
        await button.click();
        await (await response).finished();
        await page.waitForLoadState("networkidle");
        return performance.now() - start;
      });
    }
    return rows;
  } finally {
    await browser?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      const exit = once(child, "exit");
      child.kill("SIGTERM");
      const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
      await exit;
      clearTimeout(timer);
    }
    await cleanupRun(run);
    rmSync(directory, { recursive: true, force: true });
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await countDatabaseTrips();
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(result, null, 2) + "\n");
  console.log(
    JSON.stringify(
      result.map(({ name, roundTrips, median, p95 }) => ({
        name,
        trips: [...new Set(roundTrips)],
        median,
        p95,
      })),
      null,
      2,
    ),
  );
}
