import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Laptop, UserCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { logout } from "../core/auth/auth";
import { revokeSession } from "../core/auth/auth-api";
import { getOrCreateDeviceId } from "../core/auth/token-store";
import { requireAuth } from "../core/auth/guards";
import { sessionsQuery } from "../core/auth/queries";
import { formatRelativeTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { deleteMyAccount, updateMyProfile } from "../core/organizations/profile-api";
import { meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/account-settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Account — Nodora Console" }];
}

export async function clientLoader() {
  requireAuth();
  const [me, sessions] = await Promise.all([
    queryClient.ensureQueryData(meQuery()),
    queryClient.ensureQueryData(sessionsQuery()),
  ]);
  return { me, sessions };
}

export default function AccountSettings({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const timezone = useTimezone();
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });
  const { data: sessions } = useQuery({ ...sessionsQuery(), initialData: loaderData.sessions });
  const thisDeviceId = getOrCreateDeviceId();

  const [displayName, setDisplayName] = useState(me.displayName);
  const [phone, setPhone] = useState(me.phone);
  const [avatarUrl, setAvatarUrl] = useState(me.avatarUrl);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      // PATCH /me overwrites the whole profile (see updateMyProfile's own
      // doc comment) — currentOrganizationId/timezone are re-sent
      // unchanged so this save doesn't clobber them.
      await updateMyProfile({
        displayName,
        phone,
        avatarUrl,
        currentOrganizationId: me.currentOrganizationId ?? "",
        timezone: me.timezone,
      });
      await queryClient.invalidateQueries({ queryKey: meQuery().queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingSessionId(sessionId);
    try {
      await revokeSession(sessionId);
      await queryClient.invalidateQueries({ queryKey: sessionsQuery().queryKey });
      toast.success(t("account.signOutDevice"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleDelete() {
    setConfirmingDelete(false);
    setIsDeleting(true);
    try {
      await deleteMyAccount();
      // The backend already revoked every session (ADR-0042) — this
      // just clears the local copy and signs out of Firebase, the same
      // as an ordinary logout (core/auth/auth.ts).
      await logout();
      toast.success(t("account.deletedTitle"));
      void navigate("/login", { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${params.orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <UserCircle className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("account.title")}</h1>
          <p className="text-sm text-muted">{t("account.description")}</p>
        </div>
      </div>

      <form onSubmit={(e) => void handleSaveProfile(e)}>
        <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-fg">{t("account.profile")}</h2>
          <p className="mt-1 text-sm text-muted">{t("account.profileDescription")}</p>
          <div className="mt-3 space-y-3">
            <label className="block text-sm">
              <span className="text-muted">{t("common.email")}</span>
              <input
                value={me.email}
                disabled
                className="mt-1 block w-full rounded-md border border-border bg-bg px-2.5 py-1.5 text-sm text-muted"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted">{t("common.name")}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted">{t("common.phone")}</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <label className="block text-sm">
              <span className="text-muted">{t("account.avatarUrl")}</span>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
          </div>
        </div>

        <Button type="submit" disabled={isSavingProfile} className="mt-6">
          {t("common.save")}
        </Button>
      </form>

      <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-fg">{t("account.sessions")}</h2>
        <p className="mt-1 text-sm text-muted">{t("account.sessionsDescription")}</p>
        <ul className="mt-3 space-y-2">
          {sessions.map((session) => {
            const isThisDevice = session.deviceId === thisDeviceId;
            return (
              <li
                key={session.id}
                className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
              >
                <Laptop className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
                    {session.deviceName || session.platform}
                    {isThisDevice && <Badge variant="neutral">{t("account.thisDevice")}</Badge>}
                  </p>
                  <p className="text-xs text-muted">
                    {t("account.lastActive", {
                      when: formatRelativeTime(session.lastUsedAt, timezone, i18n.language),
                    })}
                  </p>
                </div>
                {!isThisDevice && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={revokingSessionId === session.id}
                    onClick={() => void handleRevokeSession(session.id)}
                    className="shrink-0"
                  >
                    {t("account.signOutDevice")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-6 max-w-lg rounded-xl border border-danger/30 bg-danger/5 p-5 shadow-sm">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-danger">
          <AlertTriangle className="h-4 w-4" strokeWidth={2} />
          {t("account.dangerZone")}
        </h2>
        <p className="mt-2 text-sm text-muted">{t("account.deleteWarning")}</p>
        <Button
          type="button"
          variant="danger"
          onClick={() => setConfirmingDelete(true)}
          disabled={isDeleting}
          className="mt-3"
        >
          {t("account.deleteAccount")}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title={t("account.confirmDeleteTitle")}
        description={t("account.confirmDeleteDescription")}
        confirmLabel={t("account.deleteAccount")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}
