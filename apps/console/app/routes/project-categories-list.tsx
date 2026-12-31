import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery } from "../core/organizations/queries";
import { createProjectCategory, deleteProjectCategory } from "../core/projects/categories-api";
import { translateCategoryLabel } from "../core/projects/category-labels";
import { projectCategoriesQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/project-categories-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Project categories — Nodora Console" }];
}

export function clientLoader(_: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(projectCategoriesQuery());
}

// Platform-wide (every organization shares the same list, unlike
// observation classifications, which an organization can replace with its
// own) — reached from the sidebar only when the signed-in user is a
// platform admin, and re-checked server-side on every write regardless.
export default function ProjectCategoriesList({ loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: me } = useQuery(meQuery());
  const { data: categories } = useQuery({ ...projectCategoriesQuery(), initialData: loaderData });

  const [newLabel, setNewLabel] = useState("");
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setIsAdding(true);
    try {
      await createProjectCategory({ label: newLabel, sortOrder: categories.length + 1 });
      setNewLabel("");
      await queryClient.invalidateQueries({ queryKey: projectCategoriesQuery().queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsAdding(false);
    }
  }

  async function handleDelete(categoryId: string) {
    setDeletingId(categoryId);
    try {
      await deleteProjectCategory(categoryId);
      await queryClient.invalidateQueries({ queryKey: projectCategoriesQuery().queryKey });
      toast.success(t("common.deletedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="p-8">
      <button type="button" onClick={() => void navigate(-1)} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </button>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("platformAdmin.projectCategories.title")}</h1>
      <p className="mt-1 max-w-lg text-sm text-muted">{t("platformAdmin.projectCategories.hint")}</p>

      {me !== undefined && !me.isPlatformAdmin ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-4 text-sm text-danger shadow-sm">
          {t("platformAdmin.forbidden")}
        </p>
      ) : (
        <>
          {categories.length === 0 ? (
            <p className="mt-4 max-w-sm rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
              {t("platformAdmin.projectCategories.noneYet")}
            </p>
          ) : (
            <ul className="mt-4 max-w-sm space-y-2">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-2"
                >
                  <span className="text-sm text-fg">{translateCategoryLabel(c, t)}</span>
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.id)}
                    disabled={deletingId === c.id}
                    className="text-xs text-danger underline disabled:opacity-50"
                  >
                    {t("common.remove")}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={(e) => void handleAdd(e)} className="mt-4 flex max-w-sm items-end gap-2">
            <label className="flex-1 text-sm">
              <span className="font-medium text-fg">{t("platformAdmin.projectCategories.newLabel")}</span>
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                required
                className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </label>
            <Button type="submit" disabled={isAdding}>
              {t("common.create")}
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
