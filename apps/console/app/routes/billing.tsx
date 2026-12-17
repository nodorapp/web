import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { createCheckoutLink } from "../core/billing/billing-api";
import { plansQuery, subscriptionQuery } from "../core/billing/queries";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery, orgMembersQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/billing";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Billing — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [subscription, plans, members, me] = await Promise.all([
    queryClient.ensureQueryData(subscriptionQuery(params.orgId)),
    queryClient.ensureQueryData(plansQuery()),
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { subscription, plans, members, me };
}

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function Billing({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const orgId = params.orgId;
  const { data: subscription } = useQuery({
    ...subscriptionQuery(orgId),
    initialData: loaderData.subscription,
  });
  const { data: plans } = useQuery({ ...plansQuery(), initialData: loaderData.plans });
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });

  const [error, setError] = useState<string | null>(null);
  const [upgradingPlanId, setUpgradingPlanId] = useState<string | null>(null);

  function limitLabel(limit: number | null): string {
    return limit === null ? t("billing.unlimited") : String(limit);
  }

  // Mirrors mobile's BillingScreen: there's no HTTP-exposed "can I manage
  // billing" check, so this infers it the same way — only the organization's
  // owner can upgrade, by the seed role data (ADR-0021/ADR-0025).
  const isOwner = members.some((m) => m.userId === me.id && m.isOwner);
  const currentPlan = plans.find((p) => p.id === subscription.planId) ?? null;

  async function handleUpgrade(planId: string, billingCycle: "monthly" | "annual") {
    setUpgradingPlanId(planId);
    setError(null);
    try {
      const checkoutUrl = await createCheckoutLink(orgId, { planId, billingCycle });
      // Just navigate, in a normal browser tab — there's no "in-app
      // browser" equivalent on web.
      window.open(checkoutUrl, "_blank", "noopener");
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setUpgradingPlanId(null);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("billing.title")}</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <h2 className="mt-6 text-lg font-semibold text-fg">{t("billing.currentPlan")}</h2>
      <div className="mt-2 max-w-lg rounded-lg border border-border bg-surface px-3 py-2">
        <p className="font-medium">{currentPlan?.name ?? subscription.planId}</p>
        <p className="text-sm text-muted">
          {subscription.status}
          {subscription.cancelAtPeriodEnd && ` · ${t("billing.cancelsAtPeriodEnd")}`}
        </p>
        {currentPlan !== null && (
          <p className="mt-2 text-sm text-muted">
            {t("billing.projectsLimit", { value: limitLabel(currentPlan.projectsLimit) })} ·{" "}
            {t("billing.usersLimit", { value: limitLabel(currentPlan.usersLimit) })} ·{" "}
            {t("billing.storageLimit", { value: limitLabel(currentPlan.storageLimitGb) })} ·{" "}
            {t("billing.photosLimit", { value: limitLabel(currentPlan.photoLimit) })}
          </p>
        )}
      </div>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("billing.plans")}</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {plans.map((plan) => {
          const isCurrent = plan.id === subscription.planId;
          const isUpgrading = upgradingPlanId === plan.id;
          return (
            <li key={plan.id} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
              <div>
                <p className="font-medium">{plan.name}</p>
                <p className="text-sm text-muted">{formatPrice(plan.monthlyPriceCents)}/mo</p>
              </div>
              {isOwner && !isCurrent && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isUpgrading}
                    onClick={() => void handleUpgrade(plan.id, "monthly")}
                    className="rounded bg-slate-900 px-3 py-1 text-sm text-white disabled:opacity-50"
                  >
                    {t("billing.upgradeMonthly")}
                  </button>
                  {plan.annualPriceCents !== null && (
                    <button
                      type="button"
                      disabled={isUpgrading}
                      onClick={() => void handleUpgrade(plan.id, "annual")}
                      className="rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-bg disabled:opacity-50 disabled:pointer-events-none"
                    >
                      {t("billing.upgradeAnnual", { price: formatPrice(plan.annualPriceCents) })}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
