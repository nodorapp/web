import { FolderKanban, HardDrive, Image, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  AssetTypePhotoReport,
  AssetTypeProject,
  AssetTypeStorageGB,
  AssetTypeUser,
  type Entitlement,
} from "../../core/billing/billing-api";

/** Badge variant for a subscription's status — shared by billing.tsx's
 * own subscription header and the platform-admin organization
 * directory (ADR-0051), which shows the same status for every row. */
export const statusBadgeVariant: Record<string, "success" | "primary" | "warning" | "danger" | "neutral"> = {
  active: "success",
  trialing: "primary",
  past_due: "warning",
  canceled: "danger",
  incomplete: "neutral",
};

const assetIcon: Record<string, typeof FolderKanban> = {
  [AssetTypeProject]: FolderKanban,
  [AssetTypeUser]: Users,
  [AssetTypeStorageGB]: HardDrive,
  [AssetTypePhotoReport]: Image,
};

const usageLabelKey: Record<string, string> = {
  [AssetTypeProject]: "billing.projectsUsage",
  [AssetTypeUser]: "billing.usersUsage",
  [AssetTypeStorageGB]: "billing.storageUsage",
  [AssetTypePhotoReport]: "billing.photosUsage",
};

// usage_counters tracks storage_gb in raw bytes, not whole gigabytes —
// a per-photo increment is a few MB, and whole-GB tracking would round
// every increment down to 0 (see bytesPerGB's own comment,
// api/internal/billing/postgres/repository.go). This is the "whatever
// later reads it" side of that conversion.
function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  // Round to one decimal, but a whole number like 1 GB prints as "1 GB",
  // not "1.0 GB" — plain number-to-string coercion drops the trailing zero.
  const rounded = unitIndex === 0 ? value : Math.round(value * 10) / 10;
  return `${rounded} ${units[unitIndex]}`;
}

/** One asset type's usage bar — an organization's own billing screen
 * (billing.tsx) and the platform-admin organization directory
 * (platform-organizations-list.tsx, ADR-0051) both render the same
 * shape (billing.Entitlement on the wire), so this lives here instead
 * of duplicated in both routes. */
export function UsageTile({ entitlement }: { entitlement: Entitlement }) {
  const { t } = useTranslation();
  const Icon = assetIcon[entitlement.assetType] ?? FolderKanban;
  const labelKey = usageLabelKey[entitlement.assetType] ?? "billing.projectsUsage";
  const limit = entitlement.limit;
  const isStorage = entitlement.assetType === AssetTypeStorageGB;
  const usedDisplay = isStorage ? formatBytes(entitlement.used) : entitlement.used;
  const limitDisplay = limit === null ? t("billing.unlimited") : isStorage ? formatBytes(limit) : limit;
  // The percentage math stays in raw bytes (both sides of the ratio are
  // in the same unit either way) — only the display strings above convert.
  const pct = limit === null ? null : Math.min(100, limit === 0 ? 100 : (entitlement.used / limit) * 100);
  const barColor = !entitlement.allowed ? "bg-danger" : pct !== null && pct >= 80 ? "bg-warning" : "bg-primary";

  return (
    <div className="rounded-lg border border-border px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
        {t(labelKey, { used: usedDisplay, limit: limitDisplay })}
      </div>
      {pct !== null && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg">
          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
