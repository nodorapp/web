import { getAnalytics, isSupported, logEvent, type Analytics } from "firebase/analytics";

import { firebaseApp } from "../firebase";

/**
 * Platform usage metrics (ADR-0015: Firebase Analytics, no custom
 * dashboard, for the MVP) — mirrors initSentry's own env-gated no-op
 * convention (core/monitoring/sentry.ts): no-ops without
 * VITE_FIREBASE_MEASUREMENT_ID. The Firebase project itself is already
 * shared with mobile/auth (ADR-0029); only a measurement ID is new here.
 * isSupported() guards environments (some privacy-hardened browsers)
 * where Analytics' IndexedDB-based storage isn't available — getAnalytics
 * would otherwise throw there. Call once, at app startup.
 */
let analyticsInstance: Analytics | null = null;

export async function initAnalytics(): Promise<void> {
  const measurementId: string | undefined = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;
  if (measurementId === undefined || measurementId === "") return;
  if (!(await isSupported())) return;

  analyticsInstance = getAnalytics(firebaseApp());
}

/**
 * Logs a page_view for an SPA route change. Plain react-router navigation
 * doesn't trigger a new one on its own — without this, only whichever
 * page loaded first would ever show up in Analytics.
 *
 * If the GA4 property behind VITE_FIREBASE_MEASUREMENT_ID has Enhanced
 * Measurement's own page-view tracking enabled (the GA4 default for a new
 * data stream — a dashboard setting, not something this file controls),
 * that already listens for History API navigation on its own and would
 * double-count every route change alongside this call; turn it off for
 * this stream if so.
 */
export function trackPageView(path: string): void {
  if (analyticsInstance === null) return;
  logEvent(analyticsInstance, "page_view", { page_path: path });
}
