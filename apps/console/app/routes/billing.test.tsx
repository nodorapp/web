import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { OrgMember } from "../core/organizations/members-api";
import type { Profile } from "../core/organizations/profile-api";
import type { Plan, Subscription } from "../core/billing/billing-api";
import Billing from "./billing";
import type { Route } from "./+types/billing";

const { createCheckoutLink } = vi.hoisted(() => ({
  createCheckoutLink: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/billing/billing-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/billing/billing-api")>()),
  createCheckoutLink,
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

function renderBilling(loaderData: Route.ComponentProps["loaderData"]) {
  currentMembers = loaderData.members;
  currentProfile = loaderData.me;
  const queryClient = new QueryClient();
  const props = { params: { orgId: "org-1" }, loaderData } as Route.ComponentProps;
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
    window.open = vi.fn();
  });

  afterEach(() => {
    window.open = originalOpen;
  });

  it("hides upgrade buttons from a non-owner", () => {
    renderBilling({
      subscription: subscription(),
      plans: [plan()],
      members: [member({ userId: "user-1", isOwner: false })],
      me: profile(),
    });

    expect(screen.queryByRole("button", { name: /Upgrade/ })).not.toBeInTheDocument();
  });

  it("shows upgrade buttons to the owner, for plans other than the current one", () => {
    renderBilling({
      subscription: subscription({ planId: "plan-free" }),
      plans: [plan({ id: "plan-free", name: "Free" }), plan({ id: "plan-pro", name: "Pro" })],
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
});
