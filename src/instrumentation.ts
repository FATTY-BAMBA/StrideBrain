import type { Instrumentation } from "next";
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  const { reportServerError } = await import("./lib/telemetry/sentry");
  const id = request.headers["x-stridebrain-request-id"];
  await reportServerError(error, typeof id === "string" ? id : crypto.randomUUID());
};
