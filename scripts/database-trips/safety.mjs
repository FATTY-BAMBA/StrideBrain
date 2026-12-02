/** Only structural error names/codes may leave the disposable server. */
export function safeError(error) {
  const names = new Set([
    "Error",
    "TypeError",
    "RangeError",
    "TimeoutError",
    "AbortError",
    "PrismaClientKnownRequestError",
    "PrismaClientUnknownRequestError",
    "PrismaClientInitializationError",
    "PrismaClientValidationError",
  ]);
  const name = names.has(error?.name) ? error.name : "Error";
  const code =
    typeof error?.code === "string" &&
    /^(?:[0-9][0-9A-Z]{4}|P[0-9]{4}|E[A-Z_]{2,40})$/.test(error.code)
      ? error.code
      : undefined;
  return { name, ...(code ? { code } : {}) };
}

export class TripFailure extends Error {}
export async function boundedStep(flow, step, work, timeout) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TripFailure(`${flow}/${step}: TIMEOUT`)), timeout);
      }),
    ]);
  } catch (error) {
    if (error instanceof TripFailure) throw error;
    const { name, code } = safeError(error);
    throw new TripFailure(`${flow}/${step}: ${name}${code ? ` ${code}` : ""}`);
  } finally {
    clearTimeout(timer);
  }
}

/** Attach a rejection handler before an intervening click can fail or time out. */
export function observe(promise) {
  void promise.catch(() => {});
  return promise;
}
