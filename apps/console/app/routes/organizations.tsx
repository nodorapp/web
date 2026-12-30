import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { switchOrganization } from "../core/organizations/active-org";
import { createOrganization } from "../core/organizations/organizations-api";
import { organizationsQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/organizations";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organizations — Nodora Console" }];
}

export function clientLoader() {
  requireAuth();
  return queryClient.ensureQueryData(organizationsQuery());
}

// Picking one here does the same thing the org switcher on the dashboard
// does (PATCH /me, ADR-0037) — this page doubles as the landing spot when
// there's no current organization yet and as the full list; settings land
// on their own page per org (routes/org-settings.tsx).
export default function Organizations({ loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { data: organizations } = useQuery({ ...organizationsQuery(), initialData: loaderData });
  const navigate = useNavigate();
  const toast = useToast();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  async function selectOrganization(id: string) {
    setSwitchingId(id);
    try {
      await switchOrganization(id);
      void navigate(`/orgs/${id}`);
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setSwitchingId(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      const org = await createOrganization({ name, taxId: "" });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      await selectOrganization(org.id);
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsCreating(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-start justify-center bg-bg p-4 py-16">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <div className="w-full max-w-sm">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-base font-bold text-white">
          N
        </div>
        <h1 className="mt-4 text-center text-xl font-semibold tracking-tight text-fg">
          {t("organizations.title")}
        </h1>

        {organizations.length === 0 ? (
          <p className="mt-6 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
            {t("organizations.noneYet")}
          </p>
        ) : (
          <ul className="mt-6 space-y-2">
            {organizations.map((org) => (
              <li key={org.id}>
                <button
                  type="button"
                  onClick={() => void selectOrganization(org.id)}
                  disabled={switchingId === org.id}
                  className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-left text-sm font-medium text-fg shadow-sm transition-colors hover:bg-bg disabled:opacity-50"
                >
                  {org.name}
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-6 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <h2 className="text-sm font-semibold text-fg">{t("organizations.newOrganization")}</h2>
          <label className="mt-3 block text-sm">
            <span className="text-muted">{t("organizations.name")}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <button
            type="submit"
            disabled={isCreating}
            className="mt-3 w-full rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none"
          >
            {t("common.create")}
          </button>
        </form>
      </div>
    </main>
  );
}
