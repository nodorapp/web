import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { OrgMember } from "../core/organizations/members-api";
import type { Profile } from "../core/organizations/profile-api";
import { AssetTypePhotoReport, AssetTypeProject, AssetTypeStorageGB, AssetTypeUser, type Entitlement, type Plan, type Purchase, type Subscription } from "../core/billing/billing-api";
import Billing from "./billing";
import type { Route } from "./+types/billing";

const { createCheckoutLink, cancelSubscription, changeBillingCycle } = vi.hoisted(() => ({
  createCheckoutLink: vi.fn<() => Promise<string>>(),
  cancelSubscription: vi.fn<() => Promise<void>>(),
  changeBillingCycle: vi.fn<() => Promise<void>>(),
}));
vi.mock("../core/billing/billing-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/billing/billing-api")>()),
  createCheckoutLink,
  cancelSubscription,
  changeBillingCycle,
}));

// organizations/queries pulls in listOrgMembers and getMyProfile for the
// isOwner check — stub both so a stale-and-refetch never reaches the
// real network from this test.
let currentMembers: OrgMember[] = [];
let currentProfile: Profile = {
  id: "",
  email: "",
  displayName: "",
  phone: "",
  avatarUrl: "",
  currentOrganizationId: null,
  timezone: "",
  isPlatformAdmin: false,
};
vi.mock("../core/organizations/members-api", () => ({
  listOrgMembers: () => Promise.resolve(currentMembers),
}));
vi.mock("../core/organizations/profile-api", () => ({
  getMyProfile: () => Promise.resolve(currentProfile),
}));

function plan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: "plan-pro",
    slug: "pro",
    name: "Pro",
    monthlyPriceCents: 4900,
    annualPriceCents: 49000,
    projectsLimit: null,
    usersLimit: 20,
    storageLimitGb: 50,
    photoLimit: null,
    features: {},
    ...overrides,
  };
}

function subscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: "sub-1",
    organizationId: "org-1",
    planId: "plan-free",
    status: "active",
    cancelAtPeriodEnd: false,
    ...overrides,
  };
}

function entitlements(): Entitlement[] {
  return [
    { assetType: AssetTypeProject, limit: 1, used: 0, allowed: true },
    { assetType: AssetTypeUser, limit: 3, used: 1, allowed: true },
    { assetType: AssetTypeStorageGB, limit: 1, used: 0, allowed: true },
    { assetType: AssetTypePhotoReport, limit: 50, used: 0, allowed: true },
  ];
}

function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: "purchase-1",
    purchasableType: "subscription_invoice",
    amountCents: 4900,
    currency: "usd",
    status: "succeeded",
    createdAt: "2026-01-15T00:00:00Z",
    receiptUrl: null,
    ...overrides,
  };
}

function member(overrides: Partial<OrgMember> = {}): OrgMember {
  return {
    userId: "user-1",
    email: "a@b.com",
    name: "Ana",
    roleId: "role-owner",
    roleName: "Owner",
    isOwner: true,
    ...overrides,
  };
}

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "user-1",
    email: "a@b.com",
    displayName: "Ana",
    phone: "",
    avatarUrl: "",
    currentOrganizationId: "org-1",
    timezone: "",
    isPlatformAdmin: false,
    ...overrides,
  };
}

type LoaderData = Route.ComponentProps["loaderData"];

function renderBilling(loaderData: Omit<LoaderData, "purchases"> & Partial<Pick<LoaderData, "purchases">>) {
  const fullLoaderData: LoaderData = { purchases: [], ...loaderData };
  currentMembers = fullLoaderData.members;
  currentProfile = fullLoaderData.me;
  const queryClient = new QueryClient();
  const props = { params: { orgId: "org-1" }, loaderData: fullLoaderData } as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <Billing {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const originalOpen = window.open;

// Critical flow: billing is the one place real money moves. The upgrade
// button must only exist for the organization's owner (ADR-0021/ADR-0025
// — there's no HTTP-exposed "can I manage billing" check, so the UI's own
// gating is the only thing stopping a non-owner from seeing it) and must
// open the backend's own checkout-link redeem URL, never the raw Stripe
// session.
describe("billing route", () => {
  beforeEach(() => {
    createCheckoutLink.mockReset();
    cancelSubscription.mockReset();
    changeBillingCycle.mockReset();
    cancelSubscription.mockResolvedValue(undefined);
    changeBillingCycle.mockResolvedValue(undefined);
    window.open = vi.fn();
  });

  afterEach(() => {
    window.open = originalOpen;
  });

  it("hides upgrade buttons from a non-owner", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      entitlements: entitlements(),
      members: [member({ userId: "user-1", isOwner: false })],
      me: profile(),
    });

    expect(screen.queryByRole("button", { name: /Upgrade/ })).not.toBeInTheDocument();
  });

  it("shows upgrade buttons to the owner, for plans other than the current one", () => {
    renderBilling({
      subscription: subscription({ planId: "plan-free" }),
      plans: [plan({ id: "plan-free", name: "Free" }), plan({ id: "plan-pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    expect(screen.getAllByRole("button", { name: /Upgrade monthly/ })).toHaveLength(1);
  });

  it("creates a checkout link and opens it in a new tab when the owner upgrades", async () => {
    createCheckoutLink.mockResolvedValue("https://console.example/billing/checkout/tok_123");
    const user = userEvent.setup();

    renderBilling({
      subscription: subscription({ planId: "plan-free" }),
      plans: [plan({ id: "plan-free", name: "Free" }), plan({ id: "plan-pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    await user.click(screen.getByRole("button", { name: "Upgrade monthly" }));

    expect(createCheckoutLink).toHaveBeenCalledWith("org-1", { planId: "plan-pro", billingCycle: "monthly" });
    expect(window.open).toHaveBeenCalledWith(
      "https://console.example/billing/checkout/tok_123",
      "_blank",
      "noopener",
    );
  });

  it("shows usage against each entitlement's limit", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      entitlements: [
        { assetType: AssetTypeProject, limit: 1, used: 1, allowed: false },
        { assetType: AssetTypeUser, limit: 3, used: 1, allowed: true },
        { assetType: AssetTypeStorageGB, limit: null, used: 0, allowed: true },
        { assetType: AssetTypePhotoReport, limit: 50, used: 0, allowed: true },
      ],
      members: [member()],
      me: profile(),
    });

    expect(screen.getByText("1 / 1 projects")).toBeInTheDocument();
    expect(screen.getByText("1 / 3 users")).toBeInTheDocument();
    expect(screen.getByText("0 B / Unlimited")).toBeInTheDocument();
  });

  // usage_counters tracks storage in raw bytes (see billing.tsx's own
  // formatBytes comment) — a limit/used pair in bytes must come out
  // human-readable, not as a literal byte count.
  it("formats storage usage in human-readable units, not raw bytes", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      entitlements: [
        { assetType: AssetTypeProject, limit: 1, used: 0, allowed: true },
        { assetType: AssetTypeUser, limit: 3, used: 0, allowed: true },
        { assetType: AssetTypeStorageGB, limit: 1073741824, used: 10485760, allowed: true },
        { assetType: AssetTypePhotoReport, limit: 50, used: 0, allowed: true },
      ],
      members: [member()],
      me: profile(),
    });

    expect(screen.getByText("10 MB / 1 GB")).toBeInTheDocument();
  });

  it("marks the current plan and the popular plan separately", () => {
    renderBilling({
      subscription: subscription({ planId: "plan-free" }),
      plans: [plan({ id: "plan-free", slug: "free", name: "Free" }), plan({ id: "plan-pro", slug: "pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    expect(screen.getByText("Current")).toBeInTheDocument();
    expect(screen.getByText("Most popular")).toBeInTheDocument();
  });

  it("offers cancel and billing-cycle actions on the current paid plan, but not on the free plan", () => {
    renderBilling({
      subscription: subscription({ planId: "plan-pro" }),
      plans: [plan({ id: "plan-free", slug: "free", name: "Free", annualPriceCents: null }), plan({ id: "plan-pro", slug: "pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    expect(screen.getByRole("button", { name: "Cancel plan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch to monthly billing" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch to annual billing" })).toBeInTheDocument();
  });

  it("hides the cancel button once the subscription is already scheduled to cancel", () => {
    renderBilling({
      subscription: subscription({ planId: "plan-pro", cancelAtPeriodEnd: true }),
      plans: [plan({ id: "plan-free", slug: "free", name: "Free" }), plan({ id: "plan-pro", slug: "pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    expect(screen.queryByRole("button", { name: "Cancel plan" })).not.toBeInTheDocument();
  });

  it("cancels the subscription only after the confirmation dialog is accepted", async () => {
    const user = userEvent.setup();
    renderBilling({
      subscription: subscription({ planId: "plan-pro" }),
      plans: [plan({ id: "plan-free", slug: "free", name: "Free" }), plan({ id: "plan-pro", slug: "pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    await user.click(screen.getByRole("button", { name: "Cancel plan" }));
    expect(cancelSubscription).not.toHaveBeenCalled();

    // The open ConfirmDialog has its own "Cancel plan" confirm button,
    // rendered alongside the plan card's — the dialog's is the last one.
    const cancelButtons = screen.getAllByRole("button", { name: "Cancel plan" });
    await user.click(cancelButtons[cancelButtons.length - 1]);
    expect(cancelSubscription).toHaveBeenCalledWith("org-1");
  });

  it("changes the billing cycle when a switch button is clicked", async () => {
    const user = userEvent.setup();
    renderBilling({
      subscription: subscription({ planId: "plan-pro" }),
      plans: [plan({ id: "plan-free", slug: "free", name: "Free" }), plan({ id: "plan-pro", slug: "pro", name: "Pro" })],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    await user.click(screen.getByRole("button", { name: "Switch to annual billing" }));

    expect(changeBillingCycle).toHaveBeenCalledWith("org-1", "annual");
  });

  it("shows an empty state when there's no purchase history", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
    });

    expect(screen.getByText("No purchases yet.")).toBeInTheDocument();
  });

  it("lists each purchase with its amount, and only links to a receipt when one exists", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      entitlements: entitlements(),
      members: [member()],
      me: profile(),
      purchases: [
        purchase({ id: "purchase-1", amountCents: 1234, receiptUrl: "https://stripe.test/receipt-1.pdf" }),
        purchase({ id: "purchase-2", purchasableType: "storage_addon", amountCents: 567, receiptUrl: null }),
      ],
    });

    expect(screen.getByText("Subscription renewal")).toBeInTheDocument();
    expect(screen.getByText("Storage add-on")).toBeInTheDocument();
    expect(screen.getByText("$12.34")).toBeInTheDocument();
    expect(screen.getByText("$5.67")).toBeInTheDocument();

    const receiptLinks = screen.getAllByRole("link", { name: "Download receipt" });
    expect(receiptLinks).toHaveLength(1);
    expect(receiptLinks[0]).toHaveAttribute("href", "https://stripe.test/receipt-1.pdf");
  });
});
