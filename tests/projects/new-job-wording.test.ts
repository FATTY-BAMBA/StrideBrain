import { expect, it } from "vitest";
import { jobsCopy } from "@/modules/localization/jobs";
import { projectListCopy } from "@/modules/localization/project-list";
import { homeDeskCopy } from "@/modules/localization/home-desk";
it.each(["en", "zh-TW"] as const)("uses the same new-job title and entry words in %s", (locale) => {
  expect(jobsCopy(locale).newJob).toBe(projectListCopy(locale).newJob);
  expect(jobsCopy(locale).newJob).toBe(homeDeskCopy(locale).newJob);
});
