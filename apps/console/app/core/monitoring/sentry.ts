import * as Sentry from "@sentry/react";

/**
 * Mirrors the other two clients' own setup: api's internal/platform/config
 * (SENTRY_DSN optional — `sentry.Init` no-ops on an empty DSN) and
 * mobile's SentryFlutter.init — same "sample every trace outside
 * production, 0.1 in it" rule as both (cmd/api/main.go, lib/app.dart).
 * Call once, at app startup, before anything else runs.
 */
export function initSentry(): void {
  const dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN;
  if (dsn === undefined || dsn === "") return;

  const environment: string = import.meta.env.VITE_SENTRY_ENVIRONMENT || "development";
  Sentry.init({
    dsn,
    environment,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: environment === "production" ? 0.1 : 1.0,
  });
}

export const captureException = Sentry.captureException;
