import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { beginGoogleSignIn, completeSignInAfterRedirect } from "../core/auth/auth";
import { redirectIfAuthenticated } from "../core/auth/guards";
import { isAppFailure } from "../core/http/app-failure";
import type { Route } from "./+types/login";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sign in — Nodora Console" }];
}

export function clientLoader() {
  redirectIfAuthenticated();
}

export default function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(true);

  useEffect(() => {
    completeSignInAfterRedirect()
      .then((signedIn) => {
        if (signedIn) {
          void navigate("/", { replace: true });
        } else {
          setIsCompleting(false);
        }
      })
      .catch((err: unknown) => {
        setError(isAppFailure(err) ? describeFailure(err) : "Sign-in failed.");
        setIsCompleting(false);
      });
  }, [navigate]);

  if (isCompleting) {
    return (
      <main className="p-8">
        <p className="text-slate-600">Signing in…</p>
      </main>
    );
  }

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Sign in</h1>
      {error !== null && <p className="text-red-600">{error}</p>}
      <button
        type="button"
        onClick={() => void beginGoogleSignIn()}
        className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-white"
      >
        Sign in with Google
      </button>
    </main>
  );
}

function describeFailure(failure: { kind: string; message?: string }): string {
  switch (failure.kind) {
    case "connection":
      return "No connection — check your network and try again.";
    case "timeout":
      return "The request timed out — try again.";
    case "unauthorized":
      return failure.message ?? "Not authorized.";
    default:
      return failure.message ?? "Something went wrong.";
  }
}
