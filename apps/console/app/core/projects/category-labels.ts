import type { ProjectCategory } from "./categories-api";

/** Translates one of the platform's ten original seeded categories
 * (identified by slug — migration 00027's backfill, api/internal/
 * projects.ProjectCategory.Slug) into the active language. Anything
 * else — an organization's own category, or one of those ten since
 * renamed by a platform admin — has no slug and shows its raw label
 * exactly as stored, in every language: there's nothing to translate
 * free text from. `t` is react-i18next's own translate function,
 * passed in rather than called here so this stays a plain function,
 * usable from a loop or a non-component helper. */
export function translateCategoryLabel(
  category: Pick<ProjectCategory, "label" | "slug">,
  t: (key: string) => string,
): string {
  if (!category.slug) return category.label;
  const key = `projectCategoryDefaults.${category.slug}`;
  const translated = t(key);
  return translated === key ? category.label : translated;
}
