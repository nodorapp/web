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

const RELATIVE_TIME_UNITS: { unit: Intl.RelativeTimeFormatUnit; ms: number }[] = [
  { unit: "year", ms: 365 * 24 * 60 * 60 * 1000 },
  { unit: "month", ms: 30 * 24 * 60 * 60 * 1000 },
  { unit: "day", ms: 24 * 60 * 60 * 1000 },
  { unit: "hour", ms: 60 * 60 * 1000 },
  { unit: "minute", ms: 60 * 1000 },
];

/**
 * A chat-style "2h ago" label for a real instant, falling back to
 * `formatDateTime` past a week — a SaaS support-ticket thread's
 * standard timestamp treatment, where recent activity reads as
 * relative time and older activity reads as an absolute one.
 */
export function formatRelativeTime(isoInstant: string, timezone: string, locale: string): string {
  const then = new Date(isoInstant).getTime();
  const diffMs = Date.now() - then;

  if (diffMs < 60 * 1000) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "second");
  }
  if (diffMs >= 7 * 24 * 60 * 60 * 1000) {
    return formatDateTime(isoInstant, timezone, locale);
  }

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const { unit, ms } of RELATIVE_TIME_UNITS) {
    if (diffMs >= ms) {
      return rtf.format(-Math.floor(diffMs / ms), unit);
    }
  }
  return rtf.format(0, "second");
}
