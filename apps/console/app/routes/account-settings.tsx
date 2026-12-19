import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, UserCircle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { logout } from "../core/auth/auth";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { deleteMyAccount } from "../core/organizations/profile-api";
import { meQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/account-settings";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Account — Nodora Console" }];
}

export async function clientLoader() {
  requireAuth();
  const me = await queryClient.ensureQueryData(meQuery());
  return { me };
}

export default function AccountSettings({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

      <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-fg">{t("account.profile")}</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div>
            <dt className="text-muted">{t("common.name")}</dt>
            <dd className="text-fg">{me.displayName}</dd>
          </div>
          <div>
            <dt className="text-muted">{t("common.email")}</dt>
            <dd className="text-fg">{me.email}</dd>
          </div>
        </dl>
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
