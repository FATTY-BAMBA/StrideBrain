"use client";
import { ErrorReporter } from "@/lib/telemetry/error-reporter";
import { RecordsState } from "@/components/ui/records-state";
export default function ErrorBoundary({ error, reset }: { error?: Error; reset: () => void }) {
  return (
    <>
      <ErrorReporter {...(error ? { error } : {})} />
      <RecordsState area="clients" reset={reset} />
    </>
  );
}
