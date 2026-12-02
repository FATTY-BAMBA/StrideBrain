import type { RuntimeContext } from "@/modules/runtime-context/contracts";
/** Transaction boundaries for a read phase and a model-call reservation. */
export interface AssistantStepsPort {
  read<T>(context: RuntimeContext, work: () => Promise<T>): Promise<T>;
  reserve<T>(context: RuntimeContext, work: () => Promise<T>): Promise<T>;
}
export const directAssistantSteps: AssistantStepsPort = {
  read: (_context, work) => work(),
  reserve: (_context, work) => work(),
};
