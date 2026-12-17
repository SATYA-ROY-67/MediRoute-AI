/** Central place to report UI errors. Logs to the console today; plug in Sentry or similar here later. */
export function reportError(error: unknown, context: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  console.error("[MediRoute] UI error", { route: window.location.pathname, ...context }, error);
}
