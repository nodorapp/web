import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, redirect, useNavigate, useSearchParams } from "react-router";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { getSessionSnapshot } from "../core/auth/session";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { switchOrganization } from "../core/organizations/active-org";
import { acceptInvite, type OrganizationSummary } from "../core/organizations/organizations-api";
import { savePendingInviteToken } from "../core/organizations/pending-invite";
import type { Route } from "./+types/invite";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Accept invitation — Nodora Console" }];
}

// Unlike every other protected route, this one can't just call
// requireAuth() and let it bounce to /login on its own — that would
// lose the token in the URL. Saving it first (pending-invite.ts) lets
// /login send the visitor back here, token and all, once they're
// signed in.
export function clientLoader({ request }: Route.ClientLoaderArgs) {
  const token = new URL(request.url).searchParams.get("token");
  if (token !== null && !getSessionSnapshot()) {
    savePendingInviteToken(token);
    throw redirect("/login");
  }
}

type Status = "accepting" | "success" | "error";

export default function Invite() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<Status>("accepting");
  const [errorMessage, setErrorMessage] = useState("");
  const [organization, setOrganization] = useState<OrganizationSummary | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (token === null || hasStarted.current) return;
    hasStarted.current = true;

    async function accept(inviteToken: string) {
      try {
        const org = await acceptInvite(inviteToken);
        // AcceptInvite doesn't set current_organization_id itself
        // (ADR-0037) — this is what actually lands the visitor on the
        // organization they just joined.
        await switchOrganization(org.id);
        setOrganization(org);
        setStatus("success");
        void navigate(`/orgs/${org.id}`, { replace: true });
      } catch (err: unknown) {
        setErrorMessage(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
        setStatus("error");
      }
    }
    void accept(token);
  }, [token, t, navigate]);

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-8 text-center shadow-sm">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-base font-bold text-white">
          N
        </div>

        {token === null && (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-fg">
              {t("invite.invalidTitle")}
            </h1>
            <p className="mt-1 text-sm text-muted">{t("invite.invalidDescription")}</p>
            <Link
              to="/"
              className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover"
            >
              {t("invite.goHome")}
            </Link>
          </>
        )}

        {token !== null && status === "accepting" && (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-fg">
              {t("invite.accepting")}
            </h1>
            <p className="mt-1 text-sm text-muted">{t("invite.acceptingDescription")}</p>
          </>
        )}

        {token !== null && status === "success" && organization !== null && (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-fg">
              {t("invite.joined", { name: organization.name })}
            </h1>
            <p className="mt-1 text-sm text-muted">{t("invite.redirecting")}</p>
          </>
        )}

        {token !== null && status === "error" && (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-fg">
              {t("invite.errorTitle")}
            </h1>
            <p className="mt-1 text-sm text-danger">{errorMessage}</p>
            <Link
              to="/"
              className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover"
            >
              {t("invite.goHome")}
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
