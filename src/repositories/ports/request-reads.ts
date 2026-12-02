import type { RuntimeContext } from "@/modules/runtime-context/contracts";
/** An authenticated request's read-only snapshots. Never pass this to a writer. */
export interface RequestReads {
  owns(context: RuntimeContext): boolean;
  read<T>(key: string, load: () => Promise<T>): Promise<T>;
}
