import { apiFetch } from "../http/client";

// Mirrors billing.AssetType* (api/internal/billing/domain.go) — the
// fixed set GET /organizations/{id}/usage reports one entry per.
export const AssetTypeProject = "project";
export const AssetTypeUser = "user";
export const AssetTypeStorageGB = "storage_gb";
export const AssetTypePhotoReport = "photo_report";

// Mirrors billing.Plan.Features' known keys (api/internal/observations/
// service.go's featurePhotoLocation, featureWhitelabelReports, etc.) —
// just the ones this console checks for client-side today.
export const FeaturePhotoLocation = "photo_location";

export interface Plan {
  id: string;
  slug: string;
  name: string;
  monthlyPriceCents: number;
  annualPriceCents: number | null;
  projectsLimit: number | null;
  usersLimit: number | null;
  storageLimitGb: number | null;
  photoLimit: number | null;
  /** feature_key -> its raw plan_features.feature_value (e.g. `{
   * photo_location: true }` for Pro/Business) — every value shipped so
   * far is a plain boolean, so that's all planHasFeature expects. */
  features: Record<string, unknown>;
}

interface PlanResponse {
  id: string;
  slug: string;
  name: string;
  monthly_price_cents: number;
  annual_price_cents?: number;
  projects_limit?: number;
  users_limit?: number;
  storage_limit_gb?: number;
  photo_limit?: number;
  features?: Record<string, unknown>;
}

function toPlan(data: PlanResponse): Plan {
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    monthlyPriceCents: data.monthly_price_cents,
    annualPriceCents: data.annual_price_cents ?? null,
    projectsLimit: data.projects_limit ?? null,
    usersLimit: data.users_limit ?? null,
    storageLimitGb: data.storage_limit_gb ?? null,
    photoLimit: data.photo_limit ?? null,
    features: data.features ?? {},
  };
}

/** Whether plan has featureKey enabled — false while plans hasn't
 * loaded yet, or for a plan with no such feature, so a slow/failed
 * fetch never shows a paid feature as available on its own (the
 * backend's own redaction/gating is the real enforcement either way,
 * same posture as isAtLimit's "permissive on missing data" note — except
 * here "permissive" would mean hiding a paid feature, not unlocking one,
 * so the safe default runs the other way). */
export function planHasFeature(plan: Plan | undefined, featureKey: string): boolean {
  return plan?.features[featureKey] === true;
}

/** Public pricing — `GET /plans` needs no auth, but calling it through apiFetch is harmless. */
export async function listPlans(): Promise<Plan[]> {
  const data = await apiFetch<PlanResponse[]>("/plans");
  return data.map(toPlan);
}

export interface Subscription {
  id: string;
  organizationId: string;
  planId: string;
  status: string;
  cancelAtPeriodEnd: boolean;
}

interface SubscriptionResponse {
  id: string;
  organization_id: string;
  plan_id: string;
  status: string;
  cancel_at_period_end: boolean;
}

function toSubscription(data: SubscriptionResponse): Subscription {
  return {
    id: data.id,
    organizationId: data.organization_id,
    planId: data.plan_id,
    status: data.status,
    cancelAtPeriodEnd: data.cancel_at_period_end,
  };
}

export async function getSubscription(organizationId: string): Promise<Subscription> {
  return toSubscription(await apiFetch<SubscriptionResponse>(`/organizations/${organizationId}/subscription`));
}

export interface Entitlement {
  assetType: string;
  limit: number | null;
  used: number;
  allowed: boolean;
}

interface EntitlementResponse {
  asset_type: string;
  limit?: number;
  used: number;
  allowed: boolean;
}

function toEntitlement(data: EntitlementResponse): Entitlement {
  return { assetType: data.asset_type, limit: data.limit ?? null, used: data.used, allowed: data.allowed };
}

/** `GET /organizations/{id}/usage` — this org's usage vs. its plan's limits, one entry per asset type. */
export async function listEntitlements(organizationId: string): Promise<Entitlement[]> {
  const data = await apiFetch<EntitlementResponse[]>(`/organizations/${organizationId}/usage`);
  return data.map(toEntitlement);
}

/**
 * Whether organizationId is already at assetType's plan limit, for a
 * create flow (new project, invite, photo upload) to disable itself
 * before the backend's own 402 (api's billing.Service.CheckLimit) would
 * otherwise be the only thing stopping it. Permissive (false) while
 * entitlements hasn't loaded yet or has no entry for assetType, so a
 * slow/failed fetch never blocks the action on its own — the backend
 * check is still there as the real gate either way.
 */
export function isAtLimit(entitlements: Entitlement[] | undefined, assetType: string): boolean {
  const entry = entitlements?.find((e) => e.assetType === assetType);
  return entry !== undefined && !entry.allowed;
}

/**
 * Creates a single-use checkout link (ADR-0021) and returns this
 * backend's own redeem URL — the real Stripe Checkout Session is only
 * created when that URL is opened, not here. Requires `billing.manage`
 * in organizationId (only the owner role has it by the seed data); the
 * caller is expected to have already gated the "upgrade" action on
 * being the organization's owner, the same way mobile's BillingScreen
 * does, since there's no HTTP-exposed "can I manage billing" check.
 */
export async function createCheckoutLink(
  organizationId: string,
  fields: { planId: string; billingCycle: "monthly" | "annual" },
): Promise<string> {
  const data = await apiFetch<{ checkout_url: string }>(
    `/organizations/${organizationId}/billing/checkout-link`,
    { method: "POST", body: { plan_id: fields.planId, billing_cycle: fields.billingCycle } },
  );
  return data.checkout_url;
}

/**
 * Schedules the organization's current paid subscription to end at the
 * close of its billing period (not immediately) — requires
 * `billing.manage`, same gate as createCheckoutLink. Stripe is the
 * source of truth; the subscription's cancelAtPeriodEnd only reflects
 * the change once its own webhook round-trips back to this backend.
 */
export async function cancelSubscription(organizationId: string): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/subscription/cancel`, { method: "POST" });
}

/**
 * Moves the organization's current paid subscription onto the same
 * plan's other billing cycle (monthly <-> annual) — a proration on the
 * existing Stripe subscription, not a new checkout (see the backend's
 * own ChangeBillingCycle for why that distinction matters).
 */
export async function changeBillingCycle(organizationId: string, billingCycle: "monthly" | "annual"): Promise<void> {
  await apiFetch<void>(`/organizations/${organizationId}/subscription/billing-cycle`, {
    method: "POST",
    body: { billing_cycle: billingCycle },
  });
}

// Mirrors billing.Purchasable* (api/internal/billing/domain.go).
export const PurchasableSubscriptionInvoice = "subscription_invoice";
export const PurchasableChecklistTemplate = "checklist_template";
export const PurchasableStorageAddon = "storage_addon";

export interface Purchase {
  id: string;
  purchasableType: string;
  amountCents: number;
  currency: string;
  status: string;
  createdAt: string;
  /** Stripe's own downloadable receipt/invoice PDF, or null when not yet known. */
  receiptUrl: string | null;
}

interface PurchaseResponse {
  id: string;
  purchasable_type: string;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
  receipt_url?: string;
}

function toPurchase(data: PurchaseResponse): Purchase {
  return {
    id: data.id,
    purchasableType: data.purchasable_type,
    amountCents: data.amount_cents,
    currency: data.currency,
    status: data.status,
    createdAt: data.created_at,
    receiptUrl: data.receipt_url ?? null,
  };
}

/** `GET /organizations/{id}/purchases` — this org's full purchase ledger, most recent first. */
export async function listPurchases(organizationId: string): Promise<Purchase[]> {
  const data = await apiFetch<PurchaseResponse[]>(`/organizations/${organizationId}/purchases`);
  return data.map(toPurchase);
}
