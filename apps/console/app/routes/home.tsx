import { redirect } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { ensureActiveOrgLoaded } from "../core/organizations/active-org";
import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Nodora Console" }];
}

// "/" never renders anything of its own — it just decides where a signed-in
// visit lands: the organization GET /me says is current (ADR-0037), or the
// organizations list if there isn't one yet.
export async function clientLoader() {
  requireAuth();
  const organizationId = await ensureActiveOrgLoaded();
  throw redirect(organizationId !== null ? `/orgs/${organizationId}` : "/organizations");
}

export default function Home() {
  return null;
}
