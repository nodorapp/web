import { useQuery } from "@tanstack/react-query";
import { Building2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { statusBadgeVariant, UsageTile } from "../components/billing/UsageTile";
import { formatDateTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import {
  activateOrganization,
  OrganizationStatusSuspended,
  suspendOrganization,
  type OrganizationDirectoryEntry,
} from "../core/organizations/organizations-api";
import { allOrganizationsQuery, meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/platform-organizations-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organizations — Nodora Console" }];
}

// Same gating as the other platform-admin pages: the API itself 403s a
// non-admin, so a non-admin's loader skips the list query and the page
// falls back to the "forbidden" message instead of letting that throw.
export async function clientLoader(_: Route.ClientLoaderArgs) {
  requireAuth();
  const me = await queryClient.ensureQueryData(meQuery());
  if (!me.isPlatformAdmin) return [];
  return queryClient.ensureQueryData(allOrganizationsQuery());
}

export default function PlatformOrganizationsList({ loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const timezone = useTimezone();
  const toast = useToast();
  const { data: me } = useQuery(meQuery());
  const { data: organizations } = useQuery({
    ...allOrganizationsQuery(),
    initialData: loaderData,
    enabled: me?.isPlatformAdmin === true,
  });

  const [search, setSearch] = useState("");
  const [suspending, setSuspending] = useState<OrganizationDirectoryEntry | null>(null);
  const [activating, setActivating] = useState<OrganizationDirectoryEntry | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  const query = search.trim().toLowerCase();
  const visible =
    query === ""
      ? organizations
      : organizations.filter(
          (org) => org.name.toLowerCase().includes(query) || org.ownerEmail.toLowerCase().includes(query),
        );

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: allOrganizationsQuery().queryKey });
  }

  async function handleConfirmSuspend(reason: string) {
    if (suspending === null) return;
    setIsWorking(true);
    try {
      await suspendOrganization(suspending.id, reason);
      await refresh();
      toast.success(t("platformAdmin.organizations.suspendedToast", { name: suspending.name }));
      setSuspending(null);
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsWorking(false);
    }
  }

  async function handleConfirmActivate() {
    if (activating === null) return;
    setIsWorking(true);
    try {
      await activateOrganization(activating.id);
      await refresh();
      toast.success(t("platformAdmin.organizations.activatedToast", { name: activating.name }));
      setActivating(null);
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <div className="p-8">
      <button type="button" onClick={() => void navigate(-1)} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </button>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Building2 className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("platformAdmin.organizations.title")}</h1>
          <p className="text-sm text-muted">{t("platformAdmin.organizations.hint")}</p>
        </div>
      </div>

      {me !== undefined && !me.isPlatformAdmin ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-danger shadow-sm">
          {t("platformAdmin.forbidden")}
        </p>
      ) : (
        <>
          <label className="relative mt-6 block max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" strokeWidth={2} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("platformAdmin.organizations.searchPlaceholder")}
              className="block w-full rounded-md border border-border bg-surface py-1.5 pl-8 pr-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>

          {visible.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
              {t("platformAdmin.organizations.noneFound")}
            </p>
          ) : (
            <ul className="mt-4 max-w-3xl space-y-3">
              {visible.map((org) => {
                const isSuspended = org.status === OrganizationStatusSuspended;
                return (
                  <li
                    key={org.id}
                    className={`rounded-xl border p-4 shadow-sm ${isSuspended ? "border-danger/40 bg-danger/5" : "border-border bg-surface"}`}
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-fg">{org.name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {org.ownerEmail !== "" ? org.ownerEmail : t("platformAdmin.organizations.noOwner")}
                          {" · "}
                          {t("platformAdmin.organizations.memberCount", { count: org.memberCount })}
                          {" · "}
                          {t("platformAdmin.organizations.createdOn", {
                            date: formatDateTime(org.createdAt, timezone, i18n.language),
                          })}
                        </span>
                      </span>
                      {org.planName !== "" && <Badge variant="primary">{org.planName}</Badge>}
                      {org.subscriptionStatus !== "" && (
                        <Badge variant={statusBadgeVariant[org.subscriptionStatus] ?? "neutral"}>
                          {t(`billing.status.${org.subscriptionStatus}`, { defaultValue: org.subscriptionStatus })}
                        </Badge>
                      )}
                      <Badge variant={isSuspended ? "danger" : "success"}>
                        {isSuspended
                          ? t("platformAdmin.organizations.suspended")
                          : t("platformAdmin.organizations.active")}
                      </Badge>
                      {isSuspended ? (
                        <Button type="button" variant="secondary" onClick={() => setActivating(org)}>
                          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
                          {t("platformAdmin.organizations.activate")}
                        </Button>
                      ) : (
                        <Button type="button" variant="secondary" onClick={() => setSuspending(org)}>
                          <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />
                          {t("platformAdmin.organizations.suspend")}
                        </Button>
                      )}
                    </div>
                    {isSuspended && org.suspendedReason !== "" && (
                      <p className="mt-2 text-sm text-danger">
                        {t("platformAdmin.organizations.suspendedReasonLabel", { reason: org.suspendedReason })}
                      </p>
                    )}
                    {org.usage.length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {org.usage.map((entitlement) => (
                          <UsageTile key={entitlement.assetType} entitlement={entitlement} />
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <SuspendOrganizationDialog
        open={suspending !== null}
        organizationName={suspending?.name ?? ""}
        isWorking={isWorking}
        onConfirm={handleConfirmSuspend}
        onCancel={() => setSuspending(null)}
      />

      <ConfirmDialog
        open={activating !== null}
        title={t("platformAdmin.organizations.activateConfirmTitle")}
        description={t("platformAdmin.organizations.activateConfirmDescription", { name: activating?.name ?? "" })}
        confirmLabel={t("platformAdmin.organizations.activate")}
        cancelLabel={t("common.cancel")}
        onConfirm={() => void handleConfirmActivate()}
        onCancel={() => setActivating(null)}
      />
    </div>
  );
}

// A reason is required to suspend (ErrSuspensionReasonRequired on the
// API side, ADR-0052), so this needs a text input ConfirmDialog doesn't
// have room for — built the same way as ConfirmDialog itself (a native
// <dialog>, shown/closed from the `open` prop).
function SuspendOrganizationDialog({
  open,
  organizationName,
  isWorking,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  organizationName: string;
  isWorking: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      setReason("");
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      className="fixed top-1/2 left-1/2 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-5 text-fg shadow-lg [&::backdrop]:bg-black/40"
    >
      <h2 className="text-base font-semibold text-fg">{t("platformAdmin.organizations.suspendConfirmTitle")}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted">
        {t("platformAdmin.organizations.suspendConfirmDescription", { name: organizationName })}
      </p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t("platformAdmin.organizations.suspendReasonPlaceholder")}
        rows={3}
        className="mt-3 block w-full rounded-md border border-border bg-bg p-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button
          type="button"
          variant="danger"
          disabled={reason.trim() === "" || isWorking}
          onClick={() => onConfirm(reason)}
        >
          {t("platformAdmin.organizations.suspend")}
        </Button>
      </div>
    </dialog>
  );
}
