/**
 * Formats a real instant (both date and time, stored server-side as a
 * UTC timestamp) in the given IANA zone (ADR-0041) — use for things like
 * an observation's `created_at` or a project's `location_recorded_at`.
 */
export function formatDateTime(isoInstant: string, timezone: string, locale: string): string {
  return new Date(isoInstant).toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  });
}

/**
 * Formats a plain calendar date with no time-of-day (a project's
 * `started_at`/`finished_at`, a progress snapshot's `recorded_on`) —
 * deliberately never timezone-converted (ADR-0041): parsing the
 * "YYYY-MM-DD" components directly and building a local `Date` from
 * them avoids the classic bug of `new Date("YYYY-MM-DD")` being
 * UTC-midnight, which can shift to the adjacent day once a timeZone
 * option is applied for a negative-UTC-offset viewer.
 */
export function formatPlainDate(isoDate: string, locale: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(locale, { dateStyle: "medium" });
}
