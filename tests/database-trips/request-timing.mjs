import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { countDatabaseTrips } from "../../scripts/database-trips/run.mjs";
// Independent parity gate; the existing off-switch budget assertions stay untouched.
const budgets = {
  Home: 27,
  Projects: 17,
  "Job list, closed": 10,
  "Job list, search": 17,
  Job: 38,
  Quote: 32,
  People: 12,
  Assistant: 84,
  "Stage change and render": 31,
  "Quote draft save and render": 144,
};
export function verifyTimingRows(rows) {
  const ids = new Set();
  for (const row of rows) {
    for (let i = 0; i < row.roundTrips.length; i++) {
      assert.equal(row.roundTrips[i], budgets[row.name], `${row.name}: timing must not add SQL`);
      const logs = row.requestTimings[i];
      assert.equal(
        logs.length,
        row.name === "Quote draft save and render" ? 3 : 1,
        `${row.name}: one log per HTTP request`,
      );
      assert.equal(
        logs.flatMap((log) => log.phases).reduce((sum, phase) => sum + (phase.statements ?? 0), 0),
        row.roundTrips[i],
        `${row.name}: all wire commands accounted for`,
      );
      for (const log of logs) {
        assert.deepEqual(Object.keys(log).sort(), [
          "afterMs",
          "event",
          "kind",
          "phases",
          "requestId",
          "route",
          "totalMs",
        ]);
        assert.equal(ids.has(log.requestId), false);
        ids.add(log.requestId);
        assert.match(log.requestId, /^[0-9a-f-]{36}$/);
        assert.equal(log.event, "REQUEST_TIMING");
        assert.ok(["page", "action", "route"].includes(log.kind));
        assert.ok(log.route.startsWith("/[locale]") || log.route.startsWith("/api/"));
        assert.equal(/PRJ-|org_|membership_|\?|@|SELECT|INSERT/.test(JSON.stringify(log)), false);
        const after = log.phases.filter((phase) => phase.name === "after");
        if (row.name === "Assistant") {
          assert.equal(after.length, 1);
          assert.equal(log.phases.filter((phase) => phase.name === "model").length, 2);
        }
        for (const phase of log.phases) {
          assert.ok(["identity", "connection", "unit", "model", "after"].includes(phase.name));
          assert.deepEqual(
            Object.keys(phase).sort(),
            phase.name === "unit"
              ? ["durationMs", "name", "startMs", "statements", "transaction"]
              : ["durationMs", "name", "startMs"],
          );
          assert.ok(phase.startMs >= 0 && phase.durationMs >= 0);
          const inAfter = after.some(
            (parent) =>
              phase.startMs >= parent.startMs &&
              phase.startMs + phase.durationMs <= parent.startMs + parent.durationMs + 0.001,
          );
          if (!inAfter)
            assert.ok(
              phase.startMs + phase.durationMs <= log.totalMs + 0.001,
              `${row.name}: request span must end within totalMs`,
            );
          if (phase.name === "unit") {
            assert.ok(Number.isInteger(phase.statements) && phase.statements > 0);
            if (!phase.transaction) assert.equal(phase.statements, 1);
          }
        }
      }
    }
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await countDatabaseTrips({
    requestTiming: false,
    verifyDiagnostics: true,
    diagnosticsOnly: true,
  });
  const rows = await countDatabaseTrips({
    samples: 3,
    warmups: 5,
    requestTiming: true,
    verifyDiagnostics: true,
  });
  verifyTimingRows(rows);
  console.log(
    "Request timing: all ten budgets, spans, log cardinality, model and after work passed.",
  );
}
