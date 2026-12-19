import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { useToast } from "../components/ui/Toast";
import { signInWithGoogle } from "../core/auth/auth";
import { redirectIfAuthenticated } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { takePendingInviteToken } from "../core/organizations/pending-invite";
import type { Route } from "./+types/login";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sign in — Nodora Console" }];
}

export function clientLoader() {
  redirectIfAuthenticated();
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.56 2.7-3.86 2.7-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.94v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.95 10.7a5.4 5.4 0 0 1 0-3.4V4.97H.94a9 9 0 0 0 0 8.06l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.51.46 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .94 4.97L3.95 7.3C4.66 5.17 6.65 3.58 9 3.58Z"
      />
    </svg>
  );
}

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function handleSignIn() {
    setIsSigningIn(true);
    setError(null);
    try {
      const { accountReactivated } = await signInWithGoogle();
      if (accountReactivated) toast.success(t("login.accountReactivated"));
      const pendingInviteToken = takePendingInviteToken();
      const destination =
        pendingInviteToken !== null ? `/invite?token=${encodeURIComponent(pendingInviteToken)}` : "/";
      void navigate(destination, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("login.genericError"));
      setIsSigningIn(false);
    }
  }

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
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-fg">{t("login.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("login.subtitle")}</p>

        <button
          type="button"
          onClick={() => void handleSignIn()}
          disabled={isSigningIn}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-fg shadow-sm transition-colors hover:bg-bg disabled:opacity-50 disabled:pointer-events-none"
        >
          <GoogleMark />
          {isSigningIn ? t("login.signingIn") : t("login.signInWithGoogle")}
        </button>

        {error !== null && <p className="mt-4 text-sm text-danger">{error}</p>}
      </div>
    </main>
  );
}
