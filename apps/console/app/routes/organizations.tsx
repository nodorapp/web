import { requireAuth } from "../core/auth/guards";
import type { Route } from "./+types/organizations";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organizations — Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
}

export default function Organizations() {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Organizations</h1>
      <p className="text-slate-600">List/create/settings land in Phase 4.</p>
    </main>
  );
}
