"use client";
import { useEffect } from "react";
import { reportClientError } from "./client";
export function ErrorReporter({ error }: { error?: Error }) {
  useEffect(() => {
    if (error) reportClientError(error);
  }, [error]);
  return null;
}
