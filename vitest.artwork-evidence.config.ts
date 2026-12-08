import base from "./vitest.config";
import { defineConfig } from "vitest/config";
export default defineConfig({
  ...base,
  test: { ...base.test, include: ["tests/artwork/browser.evidence.ts"], maxWorkers: 1 },
});
