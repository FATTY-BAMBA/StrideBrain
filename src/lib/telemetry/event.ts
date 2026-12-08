/** Build a new object rather than trying to redact an unknown provider payload.
 * Free-form messages, function names and stack paths can contain customer data. */
const errorTypes = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "ReferenceError",
  "SyntaxError",
  "URIError",
  "EvalError",
]);
export const validRequestId = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function safeErrorEvent(
  error: unknown,
  requestId: string,
  environment: string,
  release?: string,
) {
  const value = error instanceof Error ? error : undefined;
  const frames = (value?.stack ?? "")
    .split("\n")
    .slice(1, 21)
    .flatMap((line) => {
      const match = /:(\d{1,7}):(\d{1,7})\)?$/.exec(line);
      return match
        ? [{ filename: "application", lineno: Number(match[1]), colno: Number(match[2]) }]
        : [];
    })
    .reverse();
  return {
    platform: "javascript",
    level: "error",
    environment: ["production", "preview", "development"].includes(environment)
      ? environment
      : "development",
    ...(release && /^[a-f0-9]{7,40}$/.test(release) ? { release } : {}),
    tags: { request_id: validRequestId(requestId) ? requestId : crypto.randomUUID() },
    exception: {
      values: [
        {
          type: errorTypes.has(value?.name ?? "") ? value!.name : "Error",
          value: "Application error (message removed)",
          stacktrace: { frames },
        },
      ],
    },
  };
}
export type SafeErrorEvent = ReturnType<typeof safeErrorEvent>;
