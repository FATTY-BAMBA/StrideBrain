import assert from "node:assert/strict";
import { countDatabaseTrips } from "../../scripts/database-trips/run.mjs";
// Exact counts: a deliberate improvement lowers these in the same commit.
const budgets = {
  Home: 29,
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
const results = await countDatabaseTrips({ samples: 3, warmups: 5 });
const home = results.filter((row) => row.name === "Home");
assert.deepEqual(
  home.map((row) => row.comparedJobs),
  [0, 1, 3, 10],
);
assert.equal(new Set(home.flatMap((row) => row.roundTrips)).size, 1);
assert.ok(budgets.Home <= 30);
for (const result of results) {
  for (const trips of result.roundTrips)
    assert.equal(
      trips,
      budgets[result.name],
      `${result.name}: update the explicit budget only with a reviewed trip change`,
    );
}
