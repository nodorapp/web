import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "./profile-api";

const { getMyProfile, updateMyProfile } = vi.hoisted(() => ({
  getMyProfile: vi.fn<() => Promise<Profile>>(),
  updateMyProfile: vi.fn<(fields: unknown) => Promise<Profile>>(),
}));
vi.mock("./profile-api", () => ({ getMyProfile, updateMyProfile }));

const { ensureActiveOrgLoaded, getActiveOrgSnapshot, resetActiveOrg, switchOrganization } = await import(
  "./active-org"
);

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

// Critical flow: ADR-0037's session-landing organization. It's read once
// per session from GET /me (never cached client-side across reloads) and
// switching it round-trips through PATCH /me rather than being purely
// local state.
describe("active org", () => {
  beforeEach(() => {
    resetActiveOrg();
    getMyProfile.mockReset();
    updateMyProfile.mockReset();
  });

  it("loads the organization id from the profile once, then caches it", async () => {
    getMyProfile.mockResolvedValue(profile({ currentOrganizationId: "org-1" }));

    const first = await ensureActiveOrgLoaded();
    const second = await ensureActiveOrgLoaded();

    expect(first).toBe("org-1");
    expect(second).toBe("org-1");
    expect(getMyProfile).toHaveBeenCalledTimes(1);
    expect(getActiveOrgSnapshot()).toEqual({ status: "ready", organizationId: "org-1" });
  });

  it("dedupes concurrent loads into a single profile fetch", async () => {
    let resolveProfile!: (p: Profile) => void;
    getMyProfile.mockReturnValue(
      new Promise((resolve) => {
        resolveProfile = resolve;
      }),
    );

    const a = ensureActiveOrgLoaded();
    const b = ensureActiveOrgLoaded();
    resolveProfile(profile({ currentOrganizationId: "org-1" }));

    expect(await a).toBe("org-1");
    expect(await b).toBe("org-1");
    expect(getMyProfile).toHaveBeenCalledTimes(1);
  });

  it("switchOrganization persists via PATCH /me and updates local state immediately", async () => {
    getMyProfile.mockResolvedValue(profile({ currentOrganizationId: "org-1" }));
    updateMyProfile.mockResolvedValue(profile({ currentOrganizationId: "org-2" }));

    await switchOrganization("org-2");

    expect(updateMyProfile).toHaveBeenCalledWith(
      expect.objectContaining({ currentOrganizationId: "org-2" }),
    );
    expect(getActiveOrgSnapshot()).toEqual({ status: "ready", organizationId: "org-2" });
  });

  it("resetActiveOrg clears state so the next signed-in user re-reads it fresh", async () => {
    getMyProfile.mockResolvedValue(profile({ currentOrganizationId: "org-1" }));
    await ensureActiveOrgLoaded();

    resetActiveOrg();

    expect(getActiveOrgSnapshot()).toEqual({ status: "idle" });
    getMyProfile.mockResolvedValue(profile({ currentOrganizationId: "org-9" }));
    expect(await ensureActiveOrgLoaded()).toBe("org-9");
  });
});
