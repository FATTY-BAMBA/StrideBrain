import { test } from "node:test";
import assert from "node:assert/strict";
import { boundedStep, safeError, observe } from "../../scripts/database-trips/safety.mjs";

test("a stuck response names its flow and step and does not hang", async () => {
  await assert.rejects(
    boundedStep("Assistant", "response body", () => new Promise(() => {}), 10),
    { message: "Assistant/response body: TIMEOUT" },
  );
});
test("each cleanup is independently bounded so a failed browser does not skip database cleanup", async () => {
  const done = [];
  for (const step of ["browser", "server", "database"]) {
    try {
      await boundedStep(
        "Cleanup",
        step,
        () => (step === "browser" ? new Promise(() => {}) : done.push(step)),
        10,
      );
    } catch (error) {
      assert.equal(error.message, "Cleanup/browser: TIMEOUT");
    }
  }
  assert.deepEqual(done, ["server", "database"]);
});
test("nested waits retain the failing step instead of replacing it with sample", async () => {
  await assert.rejects(
    boundedStep(
      "Quote",
      "sample",
      () => boundedStep("Quote", "preview body", () => new Promise(() => {}), 10),
      100,
    ),
    { message: "Quote/preview body: TIMEOUT" },
  );
});
test("only known structural error names and codes are reported", async () => {
  const error = Object.assign(new TypeError("postgresql://secret SELECT private value"), {
    code: "ECONNREFUSED",
  });
  assert.deepEqual(safeError(error), { name: "TypeError", code: "ECONNREFUSED" });
  assert.deepEqual(
    safeError({ name: "customer name", code: "SELECT private", message: "secret" }),
    { name: "Error" },
  );
  await assert.rejects(
    boundedStep(
      "Home",
      "request",
      () => {
        throw error;
      },
      100,
    ),
    { message: "Home/request: TypeError ECONNREFUSED" },
  );
});

test("an early response failure stays handled until the click settles", async () => {
  const pending = observe(Promise.reject(new Error("response failed")));
  await new Promise((resolve) => setTimeout(resolve, 10));
  await assert.rejects(pending, { message: "response failed" });
});
