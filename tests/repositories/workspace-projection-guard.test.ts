import { expect, it, vi } from "vitest";
import { projectWorkspaceDatabase } from "@/repositories/prisma/project-workspace-database";
it.each(["stage", "AND", "assignments", "businessKey"])(
  "refuses unsupported where.%s before querying",
  async (key) => {
    const db = { $queryRaw: vi.fn() };
    const projection = projectWorkspaceDatabase(db as never);
    await expect(
      projection.project.findFirst({
        where: { id: "job", organizationId: "firm", deletedAt: null, [key]: undefined },
      } as never),
    ).rejects.toThrow("UNSUPPORTED_PROJECT_FILTER");
    expect(db.$queryRaw).not.toHaveBeenCalled();
  },
);
