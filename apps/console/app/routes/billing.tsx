import { useQuery } from "@tanstack/react-query";
import { Check, CreditCard, Download, Receipt, Star } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { statusBadgeVariant, UsageTile } from "../components/billing/UsageTile";
import { requireAuth } from "../core/auth/guards";
import {
  cancelSubscription,
  changeBillingCycle,
  createCheckoutLink,
  type Plan,
  type Purchase,
} from "../core/billing/billing-api";
import { entitlementsQuery, plansQuery, purchasesQuery, subscriptionQuery } from "../core/billing/queries";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { meQuery, orgMembersQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/billing";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Billing — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [subscription, plans, entitlements, purchases, members, me] = await Promise.all([
    queryClient.ensureQueryData(subscriptionQuery(params.orgId)),
    queryClient.ensureQueryData(plansQuery()),
    queryClient.ensureQueryData(entitlementsQuery(params.orgId)),
    queryClient.ensureQueryData(purchasesQuery(params.orgId)),
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { subscription, plans, entitlements, purchases, members, me };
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
  const { data: entitlements } = useQuery({ ...entitlementsQuery(orgId), initialData: loaderData.entitlements });
  const { data: purchases } = useQuery({ ...purchasesQuery(orgId), initialData: loaderData.purchases });
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });

  const toast = useToast();
  const [upgradingPlanId, setUpgradingPlanId] = useState<string | null>(null);
  const [changingCycle, setChangingCycle] = useState<"monthly" | "annual" | null>(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  function limitLabel(limit: number | null): string {
    return limit === null ? t("billing.unlimited") : String(limit);
  }

  function planFeatures(plan: Plan): string[] {
    return [
      t("billing.projectsLimit", { value: limitLabel(plan.projectsLimit) }),
      t("billing.usersLimit", { value: limitLabel(plan.usersLimit) }),
      t("billing.storageLimit", { value: limitLabel(plan.storageLimitGb) }),
      t("billing.photosLimit", { value: limitLabel(plan.photoLimit) }),
    ];
  }

  // Mirrors mobile's BillingScreen: there's no HTTP-exposed "can I manage
  // billing" check, so this infers it the same way — only the organization's
  // owner can upgrade, by the seed role data (ADR-0021/ADR-0025).
  const isOwner = members.some((m) => m.userId === me.id && m.isOwner);
  const currentPlan = plans.find((p) => p.id === subscription.planId) ?? null;

  async function handleUpgrade(planId: string, billingCycle: "monthly" | "annual") {
    setUpgradingPlanId(planId);
    try {
      const checkoutUrl = await createCheckoutLink(orgId, { planId, billingCycle });
      // Just navigate, in a normal browser tab — there's no "in-app
      // browser" equivalent on web.
      window.open(checkoutUrl, "_blank", "noopener");
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setUpgradingPlanId(null);
    }
  }

  async function handleChangeCycle(billingCycle: "monthly" | "annual") {
    setChangingCycle(billingCycle);
    try {
      await changeBillingCycle(orgId, billingCycle);
      toast.success(t("billing.billingCycleChanged"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setChangingCycle(null);
    }
  }

  async function handleCancel() {
    setConfirmingCancel(false);
    setIsCanceling(true);
    try {
      await cancelSubscription(orgId);
      toast.success(t("billing.cancelSucceeded"));
      await queryClient.invalidateQueries({ queryKey: subscriptionQuery(orgId).queryKey });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCanceling(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <CreditCard className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("billing.title")}</h1>
          <p className="text-sm text-muted">{t("billing.description")}</p>
        </div>
      </div>

      <div className="mt-6 max-w-3xl rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t("billing.currentPlan")}</h2>
            <p className="mt-1 text-lg font-semibold text-fg">{currentPlan?.name ?? subscription.planId}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusBadgeVariant[subscription.status] ?? "neutral"}>
              {t(`billing.status.${subscription.status}`, { defaultValue: subscription.status })}
            </Badge>
            {subscription.cancelAtPeriodEnd && <Badge variant="warning">{t("billing.cancelsAtPeriodEnd")}</Badge>}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {entitlements.map((ent) => (
            <UsageTile key={ent.assetType} entitlement={ent} />
          ))}
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("billing.plans")}</h2>
      <div className="mt-2 grid max-w-5xl gap-4 sm:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === subscription.planId;
          const isUpgrading = upgradingPlanId === plan.id;
          const isPopular = plan.slug === "pro";
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-xl border bg-surface p-5 shadow-sm ${
                isCurrent ? "border-primary ring-1 ring-primary" : "border-border"
              }`}
            >
              {isPopular && !isCurrent && (
                <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white">
                  <Star className="h-3 w-3" strokeWidth={2} fill="currentColor" />
                  {t("billing.popular")}
                </span>
              )}

              <div className="flex items-center justify-between">
                <p className="font-semibold text-fg">{plan.name}</p>
                {isCurrent && <Badge variant="primary">{t("billing.current")}</Badge>}
              </div>

              <div className="mt-2">
                <p className="text-2xl font-semibold tracking-tight text-fg">
                  {formatPrice(plan.monthlyPriceCents)}
                  <span className="text-sm font-normal text-muted">/{t("billing.perMonth")}</span>
                </p>
                {plan.annualPriceCents !== null && (
                  <p className="text-xs text-muted">{t("billing.annualPrice", { price: formatPrice(plan.annualPriceCents) })}</p>
                )}
              </div>

              <ul className="mt-4 flex-1 space-y-1.5">
                {planFeatures(plan).map((feature) => (
                  <li key={feature} className="flex items-start gap-1.5 text-sm text-muted">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" strokeWidth={2.5} />
                    {feature}
                  </li>
                ))}
              </ul>

              {isOwner && !isCurrent && (
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    type="button"
                    disabled={isUpgrading}
                    onClick={() => void handleUpgrade(plan.id, "monthly")}
                  >
                    {t("billing.upgradeMonthly")}
                  </Button>
                  {plan.annualPriceCents !== null && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isUpgrading}
                      onClick={() => void handleUpgrade(plan.id, "annual")}
                    >
                      {t("billing.upgradeAnnual", { price: formatPrice(plan.annualPriceCents) })}
                    </Button>
                  )}
                </div>
              )}

              {isOwner && isCurrent && plan.slug !== "free" && (
                <div className="mt-4 flex flex-col gap-2">
                  {plan.annualPriceCents !== null && (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={changingCycle !== null}
                        onClick={() => void handleChangeCycle("monthly")}
                      >
                        {t("billing.switchToMonthly")}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={changingCycle !== null}
                        onClick={() => void handleChangeCycle("annual")}
                      >
                        {t("billing.switchToAnnual")}
                      </Button>
                    </>
                  )}
                  {!subscription.cancelAtPeriodEnd && (
                    <Button
                      type="button"
                      variant="danger"
                      disabled={isCanceling}
                      onClick={() => setConfirmingCancel(true)}
                    >
                      {t("billing.cancelPlan")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("billing.purchaseHistory")}</h2>
      <PurchaseHistory purchases={purchases} />

      <ConfirmDialog
        open={confirmingCancel}
        title={t("billing.confirmCancelTitle")}
        description={t("billing.confirmCancelDescription")}
        confirmLabel={t("billing.cancelPlan")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => void handleCancel()}
        onCancel={() => setConfirmingCancel(false)}
      />
    </div>
  );
}

const purchasableTypeLabelKey: Record<string, string> = {
  subscription_invoice: "billing.purchasableType.subscription_invoice",
  checklist_template: "billing.purchasableType.checklist_template",
  storage_addon: "billing.purchasableType.storage_addon",
};

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
}

function PurchaseHistory({ purchases }: { purchases: Purchase[] }) {
  const { t, i18n } = useTranslation();

  if (purchases.length === 0) {
    return (
      <div className="mt-2 max-w-3xl rounded-xl border border-border bg-surface p-5 text-sm text-muted shadow-sm">
        {t("billing.noPurchases")}
      </div>
    );
  }

  return (
    <div className="mt-2 max-w-3xl divide-y divide-border rounded-xl border border-border bg-surface shadow-sm">
      {purchases.map((purchase) => (
        <div key={purchase.id} className="flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Receipt className="h-4 w-4" strokeWidth={2} />
            </div>
            <div>
              <p className="text-sm font-medium text-fg">
                {t(purchasableTypeLabelKey[purchase.purchasableType] ?? "billing.purchasableType.subscription_invoice")}
              </p>
              <p className="text-xs text-muted">{formatDate(purchase.createdAt, i18n.language)}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm font-semibold text-fg">{formatPrice(purchase.amountCents)}</p>
            {purchase.receiptUrl && (
              <a
                href={purchase.receiptUrl}
                target="_blank"
                rel="noopener"
                className="flex items-center gap-1 text-sm text-primary underline hover:no-underline"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={2} />
                {t("billing.downloadReceipt")}
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

