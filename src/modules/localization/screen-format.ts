import { calendarDate } from "./calendar-date";
/** Screen-only formatting. Never use for immutable document snapshots or quote paper. */
export function screenDate(value: string | Date, timezone: string): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return calendarDate(new Date(value), timezone);
}
export function screenDateTime(value: string | Date, timezone: string): string {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  return `${screenDate(date, timezone)} ${parts.find((p) => p.type === "hour")!.value}:${parts.find((p) => p.type === "minute")!.value}`;
}
export function screenFileSize(bytes: number | null | undefined): string {
  if (!bytes || !Number.isSafeInteger(bytes) || bytes < 0) return "—";
  const n = BigInt(bytes);
  const kb = (n + 512n) / 1024n;
  if (kb < 1024n) return `${kb < 1n ? 1n : kb} KB`;
  const tenths = (n * 10n + 524288n) / 1048576n;
  return `${tenths / 10n}${tenths % 10n ? `.${tenths % 10n}` : ""} MB`;
}
export function screenFileType(mime: string | null | undefined, fileName?: string): string {
  const types: Record<string, string> = {
    "application/pdf": "PDF",
    "image/jpeg": "JPG",
    "image/png": "PNG",
    "image/webp": "WEBP",
    "image/tiff": "TIFF",
    "image/svg+xml": "SVG",
  };
  const extension = fileName?.split(".").at(-1)?.toUpperCase();
  return (
    (mime && types[mime.toLowerCase()]) ||
    (extension && /^[A-Z0-9]{1,10}$/.test(extension)
      ? extension === "JPEG"
        ? "JPG"
        : extension
      : "—")
  );
}
