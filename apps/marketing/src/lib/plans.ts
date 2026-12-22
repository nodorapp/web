/**
 * Mirrors `nodorapp/api`'s real plan catalog (`plans` table, seeded by
 * `internal/migrations/00004_phase7_billing.sql` and
 * `00011_business_plan_and_pricing.sql`) — not placeholder numbers. The
 * marketing site is fully static (ADR-0045: no SSR), so it can't call the
 * live `GET /plans` the console does; this is the pragmatic static
 * mirror, same convention as `packages/ui`'s tokens.css/tokens.ts pair.
 *
 * Keep in sync by hand if a future migration changes prices or limits.
 */
export interface Plan {
  slug: "free" | "pro" | "business";
  monthlyPriceCents: number;
  annualPriceCents: number | null;
  projectsLimit: number | null;
  usersLimit: number | null;
  storageLimitGb: number;
  photoLimit: number | null;
  customObservationClassifications: boolean;
  whitelabelReports: boolean;
}

export const plans: Plan[] = [
  {
    slug: "free",
    monthlyPriceCents: 0,
    annualPriceCents: null,
    projectsLimit: 1,
    usersLimit: 3,
    storageLimitGb: 1,
    photoLimit: 50,
    customObservationClassifications: false,
    whitelabelReports: false,
  },
  {
    slug: "pro",
    monthlyPriceCents: 1900,
    annualPriceCents: 19000,
    projectsLimit: null,
    usersLimit: 10,
    storageLimitGb: 50,
    photoLimit: 2000,
    customObservationClassifications: true,
    whitelabelReports: true,
  },
  {
    slug: "business",
    monthlyPriceCents: 7900,
    annualPriceCents: 79000,
    projectsLimit: null,
    usersLimit: null,
    storageLimitGb: 250,
    photoLimit: null,
    customObservationClassifications: true,
    whitelabelReports: true,
  },
];

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}
