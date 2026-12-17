import { useQuery } from "@tanstack/react-query";
import { meQuery } from "../organizations/queries";

/**
 * The browser/OS's own configured zone — needs no permission prompt
 * (unlike Geolocation), and is the default whenever the user hasn't
 * picked an override (ADR-0041).
 */
export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * The zone every date/time on screen should be rendered in: the user's
 * saved override if they set one, otherwise the browser's own zone.
 * Reads the same `meQuery()` cache `AppShell` already warms, so this
 * doesn't trigger an extra fetch.
 */
export function useTimezone(): string {
  const { data } = useQuery(meQuery());
  const saved = data?.timezone ?? "";
  return saved !== "" ? saved : browserTimezone();
}
