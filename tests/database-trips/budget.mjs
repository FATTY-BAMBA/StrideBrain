import assert from "node:assert/strict";
import { countDatabaseTrips } from "../../scripts/database-trips/run.mjs";
// Exact counts: a deliberate improvement lowers these in the same commit.
const budgets = {
  Home: 67,
  Projects: 27,
  Job: 86,
  Quote: 88,
  People: 30,
  Assistant: 175,
  "Stage change and render": 53,
  "Quote draft save and render": 296,
};
for (const result of await countDatabaseTrips({ samples: 3, warmups: 5 })) {
  for (const trips of result.roundTrips)
    assert.equal(
      trips,
      budgets[result.name],
      `${result.name}: update the explicit budget only with a reviewed trip change`,
    );
  console.log(`${result.name}: ${budgets[result.name]} trips`);
}
