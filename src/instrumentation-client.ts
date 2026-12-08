import { reportClientError } from "./lib/telemetry/client";
window.addEventListener("error", (event) => reportClientError(event.error));
window.addEventListener("unhandledrejection", (event) => reportClientError(event.reason));
