import assert from "node:assert/strict";
import { countDatabaseTrips } from "../../scripts/database-trips/run.mjs";
// Exact counts: a deliberate improvement lowers these in the same commit.
const budgets = {
  Home: 49,
  Projects: 9,
  Job: 38,
  Quote: 33,
  People: 12,
  Assistant: 163,
  "Stage change and render": 23,
  "Quote draft save and render": 146,
};
for (const result of await countDatabaseTrips({ samples: 3, warmups: 5 })) {
  for (const trips of result.roundTrips)
    assert.equal(
      trips,
      budgets[result.name],
      `${result.name}: update the explicit budget only with a reviewed trip change`,
    );
}
