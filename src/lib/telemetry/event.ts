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
/** Retain only built assets; query/hash-bearing or non-asset locations are discarded. */
export function safeFrameFilename(value: unknown): string {
  if (typeof value !== "string" || /[?#]/.test(value)) return "application";
  let path = value.replace(/^https?:\/\/[^/]+(?=\/_next\/)/, "");
  if (/^(?:\/[A-Za-z0-9_.-]+)*\/\.next\/server\//.test(path))
    path = path.slice(path.indexOf(".next/server/"));
  if (
    path.length > 200 ||
    !/^(?:\/_next\/static\/chunks\/|\.next\/server\/)[A-Za-z0-9_\-./\[\]@()]+\.js$/.test(path) ||
    path.split("/").some((part) => part === ".." || part === ".") ||
    /[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(path)
  )
    return "application";
  return path;
}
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
        ? [
            {
              filename: safeFrameFilename(
                line
                  .slice(0, match.index)
                  .trim()
                  .replace(/^at\s+/, "")
                  .split(" (")
                  .at(-1),
              ),
              lineno: Number(match[1]),
              colno: Number(match[2]),
            },
          ]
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
