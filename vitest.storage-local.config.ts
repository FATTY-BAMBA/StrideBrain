import base from "./vitest.config";
import { defineConfig } from "vitest/config";
export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["tests/artwork/storage.local.ts"],
    globalSetup: [],
    setupFiles: [],
    maxWorkers: 1,
  },
});
