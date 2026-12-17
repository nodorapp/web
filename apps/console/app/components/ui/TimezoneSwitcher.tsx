import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { browserTimezone } from "../../core/datetime/timezone";
import { meQuery } from "../../core/organizations/queries";
import { updateMyProfile } from "../../core/organizations/profile-api";
import { queryClient } from "../../core/query-client";

// Every IANA zone, via the standard `Intl` enumeration (Baseline since
// 2022, fine for this console) — no hand-maintained list to keep in
// sync with the real tz database.
const allTimezones: string[] = Intl.supportedValuesOf("timeZone");

/**
 * Overrides the browser-detected default zone (ADR-0041), persisted to
 * the user's profile via `PATCH /me` so it follows them across sessions
 * and devices. Placed next to LanguageSwitcher/ThemeToggle — it's the
 * same kind of lightweight, always-available display preference.
 */
export function TimezoneSwitcher({ className = "" }: { className?: string }) {
  const { data: profile } = useQuery(meQuery());
  const [isSaving, setIsSaving] = useState(false);
  if (profile === undefined) return null;

  const current = profile.timezone !== "" ? profile.timezone : browserTimezone();

  async function handleChange(timezone: string) {
    setIsSaving(true);
    try {
      await updateMyProfile({
        displayName: profile!.displayName,
        phone: profile!.phone,
        avatarUrl: profile!.avatarUrl,
        currentOrganizationId: profile!.currentOrganizationId ?? "",
        timezone,
      });
      await queryClient.invalidateQueries({ queryKey: meQuery().queryKey });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <select
      value={current}
      disabled={isSaving}
      onChange={(e) => void handleChange(e.target.value)}
      aria-label="Timezone"
      className={`rounded-md border border-border bg-surface px-2 py-1 text-xs font-medium text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 ${className}`}
    >
      {allTimezones.map((tz) => (
        <option key={tz} value={tz}>
          {tz.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}
