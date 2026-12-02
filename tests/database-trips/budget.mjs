import assert from "node:assert/strict";
import { countDatabaseTrips } from "../../scripts/database-trips/run.mjs";
// Exact counts: a deliberate improvement lowers these in the same commit.
const budgets = {
  Home: 55,
  Projects: 15,
  Job: 74,
  Quote: 60,
  People: 18,
  Assistant: 169,
  "Stage change and render": 35,
  "Quote draft save and render": 212,
};
for (const result of await countDatabaseTrips({ samples: 3, warmups: 5 })) {
  for (const trips of result.roundTrips)
    assert.equal(
      trips,
      budgets[result.name],
      `${result.name}: update the explicit budget only with a reviewed trip change`,
    );
}
