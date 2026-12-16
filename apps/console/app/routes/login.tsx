import type { Route } from "./+types/login";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sign in — Nodora Console" }];
}

export default function Login() {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="text-slate-600">
        Google sign-in wires up in Phase 1 (ADR-0039).
      </p>
    </main>
  );
}
