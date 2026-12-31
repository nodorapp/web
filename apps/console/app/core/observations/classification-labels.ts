import type { ObservationClassification } from "./classifications-api";

/** Translates one of the platform's five original seeded
 * classifications (identified by slug — migration 00027's backfill,
 * api/internal/observations.ObservationClassification.Slug) into the
 * active language. Anything else — an organization's own custom
 * classification, or one of those five since renamed by a platform
 * admin — has no slug and shows its raw label exactly as stored, in
 * every language: there's nothing to translate free text from. `t` is
 * react-i18next's own translate function, passed in rather than called
 * here so this stays a plain function, usable from a loop or a
 * non-component helper (e.g. core/projects/kpis.ts's callers). */
export function translateClassificationLabel(
  classification: Pick<ObservationClassification, "label" | "slug">,
  t: (key: string) => string,
): string {
  if (!classification.slug) return classification.label;
  const key = `observationClassificationDefaults.${classification.slug}`;
  const translated = t(key);
  return translated === key ? classification.label : translated;
}
