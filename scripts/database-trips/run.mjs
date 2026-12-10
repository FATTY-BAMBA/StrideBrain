import { verifyDiagnosticResponses } from "./diagnostics.mjs";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { boundedStep, safeError, observe } from "./safety.mjs";
import { createRun, cleanupRun } from "../../tests/database/lifecycle.ts";

/** Own disposable local database; production HTTP paths, restricted logins, no provider traffic. */
export async function countDatabaseTrips({
  samples = 20,
  warmups = 5,
  requestTiming = false,
  verifyDiagnostics = false,
  diagnosticsOnly = false,
} = {}) {
  let flow = "Setup",
    step = "database";
  const deadline = Date.now() + 6 * 60_000;
  async function bounded(name, work, timeout = 30_000, cleanup = false) {
    step = name;
    return boundedStep(
      flow,
      name,
      work,
      cleanup ? timeout : Math.max(1, Math.min(timeout, deadline - Date.now())),
    );
  }

  // Independent last resort: no stuck browser, stream or cleanup can consume the CI job.
  const hardLimit = setTimeout(() => {
    console.error(`${flow}/${step}: HARD_LIMIT`);
    child?.kill("SIGKILL");
    process.exit(1);
  }, 7 * 60_000);
  let run;

  const directory = mkdtempSync(join(tmpdir(), "sb090-trips-"));
  const statePath = join(directory, "private.json");

  let child, browser;
  try {
    run = await bounded("database", () => createRun(process.env.DATABASE_URL), 60_000);
    writeFileSync(statePath, JSON.stringify({ run }), { mode: 0o600 });
    const socket = createServer();
    socket.listen(0, "127.0.0.1");
    await bounded("port", () => once(socket, "listening"));
    const port = socket.address().port;
    await bounded("port close", () => new Promise((r) => socket.close(r)));
    const origin = `http://127.0.0.1:${port}`;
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
          ...(requestTiming ? { STRIDEBRAIN_REQUEST_TIMING: "on" } : {}),
        },
        stdio: ["ignore", "pipe", "pipe", "ipc"],
      },
    );
    child.stderr.resume();
    child.on("message", (message) => {
      const { name, code } = safeError(message);
      console.error(`${flow}/${step}: server ${name}${code ? ` ${code}` : ""}`);
    });
    await bounded(
      "server ready",
      () =>
        new Promise((resolve, reject) => {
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
        }),
      60_000,
    );
    // Child output is intentionally not copied to logs: no credentials, SQL or record values.
    child.stderr.resume();
    const { tokens } = JSON.parse(readFileSync(statePath, "utf8"));
    const rows = [];
    const request = (path, options = {}) =>
      fetch(origin + path, {
        ...options,
        signal: AbortSignal.timeout(15_000),
      });
    const snapshot = async () => {
      const r = await request("/__timing/read");
      if (!r.ok) throw Error("TRIP_COUNTER_NOT_IDLE");
      return r.json();
    };
    if (verifyDiagnostics)
      await verifyDiagnosticResponses(request, snapshot, tokens, requestTiming);
    if (diagnosticsOnly) return rows;
    const reset = async () => {
      await snapshot();
      await request("/__timing/reset");
    };
    async function measure(name, work) {
      flow = name;
      const counts = [],
        traces = [],
        timingSamples = [],
        ms = [];
      for (let i = 0; i < warmups + samples; i++) {
        const elapsed = await bounded("sample", () => work(i, reset), 45_000);
        const data = await bounded("counter", snapshot);
        if (data.modelCalls !== (name === "Assistant" ? 2 : 0))
          throw Error("TRIP_MODEL_CALL_COUNT_CHANGED");
        if (i >= warmups) {
          counts.push(data.queries);
          traces.push(data.transactions);
          if (requestTiming) timingSamples.push(data.requestTimings);
          ms.push(elapsed);
        }
      }
      console.log(`${name}: ${[...new Set(counts)].join(",")} trips`);
      ms.sort((a, b) => a - b);
      rows.push({
        name,
        roundTrips: counts,
        transactions: traces,
        ...(requestTiming ? { requestTimings: timingSamples } : {}),
        samples: ms,
        median: (ms[Math.floor((ms.length - 1) / 2)] + ms[Math.floor(ms.length / 2)]) / 2,
        p95: ms[Math.ceil(ms.length * 0.95) - 1],
      });
    }
    for (const comparedJobs of [0, 1, 3, 10]) {
      const selected = await request(`/__timing/home-count/${comparedJobs}`);
      if (!selected.ok) throw Error("HOME_FIXTURE_COUNT_FAILED");
      await measure("Home", async (_i, reset) => {
        await reset();
        const start = performance.now();
        const r = await request("/en", {
          headers: { cookie: `__Host-stridebrain_demo_session=${tokens.owner}` },
        });
        const html = await r.text();
        if (
          !r.ok ||
          html.includes("The comparison with past jobs is out of date") ||
          html.includes("Some decisions are unavailable") ||
          html.includes("The saved comparison is out of date") ||
          html.includes("Saved findings are unavailable")
        )
          throw Error("HOME_FIXTURE_NOT_CURRENT");
        return performance.now() - start;
      });
      rows.at(-1).comparedJobs = comparedJobs;
    }
    for (const [name, path] of Object.entries({
      Projects: "/en/projects",
      "Job list, closed": "/en/projects?group=closed",
      "Job list, search": "/en/projects?search=PRJ-ACTIVE-001",
      Job: "/en/projects/PRJ-XINYI-026",
      Quote: "/en/projects/PRJ-XINYI-026/quote",
      People: "/en/settings/people",
    }))
      await measure(name, async (_i, reset) => {
        await reset();
        const start = performance.now();
        const r = await request(path, {
          headers: { cookie: `__Host-stridebrain_demo_session=${tokens.owner}` },
        });
        await r.text();
        if (!r.ok) throw Error(`TRIP_PAGE_${name}_${r.status}`);
        return performance.now() - start;
      });
    flow = "Assistant";
    browser = await bounded("browser launch", () =>
      chromium.launch({
        headless: true,
        ...(process.env.STRIDEBRAIN_TRIP_BROWSER_CHANNEL
          ? { channel: process.env.STRIDEBRAIN_TRIP_BROWSER_CHANNEL }
          : {}),
      }),
    );
    const context = await bounded("browser context", () => browser.newContext());
    context.setDefaultTimeout(15_000);
    context.setDefaultNavigationTimeout(15_000);
    await bounded("route", () =>
      context.route("**/*", (r) =>
        r.request().url().startsWith(origin) ? r.continue() : r.abort(),
      ),
    );
    await bounded("cookie", () =>
      context.addCookies([
        {
          name: "__Host-stridebrain_demo_session",
          value: tokens.owner,
          domain: "127.0.0.1",
          path: "/",
          secure: true,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]),
    );
    const page = await bounded("page", () => context.newPage());
    const responseFor = (predicate) => observe(page.waitForResponse(predicate));
    await bounded("navigation", () => page.goto(origin + "/en"));
    await bounded("network idle", () => page.waitForLoadState("networkidle"));
    await measure("Assistant", async (_i, reset) => {
      await page.locator("textarea").fill("What is the quote total for PRJ-XINYI-026?");
      await reset();
      const response = responseFor(
        (r) => r.request().method() === "POST" && r.url() === origin + "/en",
      );
      const start = performance.now();
      await page.getByRole("button", { name: "Ask", exact: true }).click();
      await bounded("response headers", () => response);
      const clear = page.getByRole("button", { name: "Clear conversation", exact: true });
      await bounded("answer rendered", () => clear.waitFor());
      const elapsed = performance.now() - start;
      await bounded("answer completed", snapshot);
      await clear.click();
      return elapsed;
    });
    for (const name of ["Stage change and render", "Quote draft save and render"]) {
      flow = name;
      const path = name.startsWith("Stage") ? "/en/projects" : "/en/projects/PRJ-TRIP-DRAFT/quote";
      await bounded("navigation", () => page.goto(origin + path));
      await bounded("network idle", () => page.waitForLoadState("networkidle"));
      await measure(name, async (i, reset) => {
        let button;
        if (name.startsWith("Stage")) {
          const row = page
            .locator("tr")
            .filter({ has: page.locator('a[href="/en/projects/PRJ-ACTIVE-001"]') });
          await row.getByRole("button", { name: /^Change stage:/ }).click();
          const form = page
            .locator("form")
            .filter({ has: page.locator('input[name="businessKey"][value="PRJ-ACTIVE-001"]') });
          await form
            .locator('select[name="stage"]')
            .selectOption(i % 2 ? "DISCOVERY" : "QUOTE_REVIEW");
          button = form.getByRole("button", { name: "Save stage", exact: true });
        } else {
          const applyDiscount = page.getByRole("button", { name: "+ Apply discount", exact: true });
          if (await applyDiscount.isVisible()) await applyDiscount.click();
          const preview = responseFor(
            (r) => r.request().method() === "POST" && r.url().includes(path),
          );
          await page.getByLabel("Discount amount", { exact: true }).fill(String((i % 2) + 1));
          await bounded("preview headers", () => preview);
          await bounded("preview rendered", () => page.locator("[data-quote-totals] dl").waitFor());
          await bounded("preview completed", snapshot);
          button = page.getByRole("button", { name: "Save draft", exact: true });
        }
        await reset();
        const response = responseFor(
          (r) => r.request().method() === "POST" && r.url().includes(path),
        );
        const start = performance.now();
        await button.click();
        await bounded("response headers", () => response);
        // React can cancel a consumed Flight stream on refresh without Chromium emitting
        // loadingFinished. Observe the committed UI, then the server's completed responses.
        if (name.startsWith("Stage")) {
          await bounded("stage rendered", () =>
            page
              .locator("tr")
              .filter({ has: page.locator('a[href="/en/projects/PRJ-ACTIVE-001"]') })
              .getByRole("button", {
                name: `Change stage: ${i % 2 ? "Inquiry" : "Quote"}`,
                exact: true,
              })
              .waitFor(),
          );
        } else {
          await bounded("saved version rendered", () =>
            page.getByText(`Draft version ${i + 2} saved.`, { exact: true }).waitFor(),
          );
          await bounded("save settled", () =>
            page
              .locator('section[aria-busy="false"]')
              .filter({ has: page.getByRole("button", { name: "Save draft", exact: true }) })
              .waitFor(),
          );
        }
        const elapsed = performance.now() - start;
        await bounded("render completed", snapshot);
        return elapsed;
      });
    }
    return rows;
  } finally {
    flow = "Cleanup";
    const failures = [];
    async function clean(name, work, timeout) {
      try {
        await bounded(name, work, timeout, true);
      } catch (error) {
        failures.push(error);
        console.error(error.message);
      }
    }
    await clean("browser", () => browser?.close(), 5_000);
    await clean(
      "server",
      async () => {
        if (!child || child.exitCode !== null || child.signalCode !== null) return;
        const exit = once(child, "exit");
        child.kill("SIGTERM");
        const timer = setTimeout(() => child.kill("SIGKILL"), 2_000);
        try {
          await exit;
        } finally {
          clearTimeout(timer);
        }
      },
      5_000,
    );
    if (run) await clean("database", () => cleanupRun(run), 15_000);
    rmSync(directory, { recursive: true, force: true });
    clearTimeout(hardLimit);
    if (failures.length) throw Error("TRIP_CLEANUP_FAILED");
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
