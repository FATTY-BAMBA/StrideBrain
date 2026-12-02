import type { RuntimeContext } from "@/modules/runtime-context/contracts";
/** An application loader groups pure database reads without depending on its adapter. */
export interface ReadUnitPort {
  run<T>(context: RuntimeContext, reads: () => Promise<T>): Promise<T>;
}
export const directReads: ReadUnitPort = { run: (_context, reads) => reads() };
