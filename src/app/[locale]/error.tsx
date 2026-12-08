"use client";
import { ErrorReporter } from "@/lib/telemetry/error-reporter";
import { RecordsState } from "@/components/ui/records-state";
export default function ErrorPage({ error, reset }: { error?: Error; reset: () => void }) {
  return (
    <>
      <ErrorReporter {...(error ? { error } : {})} />
      <RecordsState area="workspace" reset={reset} />
    </>
  );
}
