import { useQuery } from "@tanstack/react-query";
import { Shield, UserMinus, UserPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { addPlatformAdmin, removePlatformAdmin, type PlatformAdmin } from "../core/organizations/platform-admins-api";
import { meQuery, platformAdminsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/platform-admins-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Platform admins — Nodora Console" }];
}

// Same gating as admin-tickets-list.tsx: the API itself 403s a
// non-admin, so a non-admin's loader skips the list query and the page
// falls back to the "forbidden" message instead of letting that throw.
export async function clientLoader(_: Route.ClientLoaderArgs) {
  requireAuth();
  const me = await queryClient.ensureQueryData(meQuery());
  if (!me.isPlatformAdmin) return [];
  return queryClient.ensureQueryData(platformAdminsQuery());
}

function initials(label: string): string {
  return label.trim().slice(0, 1).toUpperCase() || "?";
}

export default function PlatformAdminsList({ loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery());
  const { data: admins } = useQuery({
    ...platformAdminsQuery(),
    initialData: loaderData,
    enabled: me?.isPlatformAdmin === true,
  });

  const toast = useToast();
  const [email, setEmail] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [adminPendingRemoval, setAdminPendingRemoval] = useState<PlatformAdmin | null>(null);

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: platformAdminsQuery().queryKey });
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setIsAdding(true);
    try {
      await addPlatformAdmin(email);
      setEmail("");
      await refresh();
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAdding(false);
    }
  }

  async function handleRemove(userId: string) {
    setAdminPendingRemoval(null);
    try {
      await removePlatformAdmin(userId);
      await refresh();
      toast.success(t("common.removedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  return (
    <div className="p-8">
      <button type="button" onClick={() => void navigate(-1)} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </button>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Shield className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("platformAdmin.admins.title")}</h1>
          <p className="text-sm text-muted">{t("platformAdmin.admins.hint")}</p>
        </div>
      </div>

      {me !== undefined && !me.isPlatformAdmin ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-danger shadow-sm">
          {t("platformAdmin.forbidden")}
        </p>
      ) : (
        <>
          <ul className="mt-6 max-w-sm space-y-2">
            {admins.map((admin) => (
              <li
                key={admin.userId}
                className="flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg text-xs font-semibold text-muted">
                  {initials(admin.displayName !== "" ? admin.displayName : admin.email)}
                </div>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-fg">
                    {admin.displayName !== "" ? admin.displayName : admin.email}
                  </span>
                  {admin.displayName !== "" && <span className="block truncate text-xs text-muted">{admin.email}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => setAdminPendingRemoval(admin)}
                  className="rounded-md p-1.5 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  aria-label={t("common.remove")}
                >
                  <UserMinus className="h-4 w-4" strokeWidth={2} />
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={(e) => void handleAdd(e)} className="mt-4 flex max-w-sm items-end gap-2">
            <label className="flex-1 text-sm">
              <span className="font-medium text-fg">{t("platformAdmin.admins.emailLabel")}</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@nodora.app"
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <Button type="submit" disabled={isAdding}>
              <UserPlus className="h-4 w-4" strokeWidth={2} />
              {t("common.create")}
            </Button>
          </form>
        </>
      )}

      <ConfirmDialog
        open={adminPendingRemoval !== null}
        title={t("platformAdmin.admins.removeConfirmTitle")}
        description={t("platformAdmin.admins.removeConfirmDescription", {
          name: adminPendingRemoval?.displayName !== "" ? adminPendingRemoval?.displayName : adminPendingRemoval?.email,
        })}
        confirmLabel={t("common.remove")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => {
          if (adminPendingRemoval !== null) void handleRemove(adminPendingRemoval.userId);
        }}
        onCancel={() => setAdminPendingRemoval(null)}
      />
    </div>
  );
}
