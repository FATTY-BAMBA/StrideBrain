import { parseStageGroup, type StageGroupKey } from "./stage-groups";

export type ProjectListQuery = Readonly<{
  group?: StageGroupKey;
  search: string;
  page: number;
  invalidGroup: boolean;
}>;
export const PROJECT_PAGE_SIZE = 50;
export function projectListQuery(input: Record<string, unknown>): ProjectListQuery {
  const search = typeof input.search === "string" ? input.search.trim().slice(0, 100) : "";
  const group = search ? undefined : parseStageGroup(input.group);
  const value =
    typeof input.page === "string" && /^[1-9]\d{0,7}$/.test(input.page) ? Number(input.page) : 1;
  return {
    ...(group ? { group } : {}),
    search,
    page: value,
    invalidGroup: !search && input.group !== undefined && !group,
  };
}
export function literalSearchPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}
