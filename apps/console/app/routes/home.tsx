import { useNavigate } from "react-router";
import { logout } from "../core/auth/auth";
import { requireAuth } from "../core/auth/guards";
import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
}

export default function Home() {
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    void navigate("/login", { replace: true });
  }

  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Nodora Console</h1>
      <p className="text-slate-600">
        Organizations/projects/billing land in later phases.
      </p>
      <button type="button" onClick={() => void handleLogout()} className="mt-4 underline">
        Sign out
      </button>
    </main>
  );
}
