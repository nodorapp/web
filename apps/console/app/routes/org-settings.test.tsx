import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { OrganizationSummary } from "../core/organizations/organizations-api";
import OrgSettings from "./org-settings";
import type { Route } from "./+types/org-settings";

const { updateOrganization, uploadOrganizationLogo, deleteOrganization } = vi.hoisted(() => ({
  updateOrganization: vi.fn(),
  uploadOrganizationLogo: vi.fn<() => Promise<void>>(),
  deleteOrganization: vi.fn(),
}));
vi.mock("../core/organizations/organizations-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/organizations/organizations-api")>()),
  updateOrganization,
  uploadOrganizationLogo,
  deleteOrganization,
}));

const { listMyOrgPermissions } = vi.hoisted(() => ({
  listMyOrgPermissions: vi.fn<() => Promise<string[]>>(),
}));
vi.mock("../core/rbac/permissions-api", () => ({ listMyOrgPermissions }));

function organization(overrides: Partial<OrganizationSummary> = {}): OrganizationSummary {
  return {
    id: "org-1",
    name: "Acme",
    taxId: "",
    settings: { accentColor: "", defaultTimezone: "", defaultLanguage: "" },
    status: "active",
    suspendedReason: "",
    suspendedAt: null,
    ...overrides,
  };
}

function renderOrgSettings(logoUrl: string | null = null) {
  const queryClient = new QueryClient();
  const props = {
    params: { orgId: "org-1" },
    loaderData: { organization: organization(), permissions: ["organization.update"], logoUrl },
  } as unknown as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <OrgSettings {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("org-settings route — logo upload", () => {
  beforeEach(() => {
    updateOrganization.mockReset();
    uploadOrganizationLogo.mockReset();
    deleteOrganization.mockReset();
    listMyOrgPermissions.mockResolvedValue(["organization.update"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows an empty-logo placeholder and an 'Upload logo' button when the org has none yet", () => {
    renderOrgSettings(null);

    expect(screen.getByText("No logo uploaded")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload logo" })).toBeInTheDocument();
  });

  it("shows the current logo and a 'Change logo' button once one is set", () => {
    renderOrgSettings("https://example.test/logo.png");

    expect(screen.getByRole("img")).toHaveAttribute("src", "https://example.test/logo.png");
    expect(screen.getByRole("button", { name: "Change logo" })).toBeInTheDocument();
  });

  it("uploads the selected file and shows a success toast", async () => {
    uploadOrganizationLogo.mockResolvedValue(undefined);
    renderOrgSettings(null);

    const file = new File(["fake-image-bytes"], "logo.png", { type: "image/png" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, file);

    expect(await screen.findByText("Logo updated")).toBeInTheDocument();
    expect(uploadOrganizationLogo).toHaveBeenCalledWith("org-1", file);
  });

  it("shows an error toast when the upload fails", async () => {
    uploadOrganizationLogo.mockRejectedValue(new Error("boom"));
    renderOrgSettings(null);

    const file = new File(["fake-image-bytes"], "logo.png", { type: "image/png" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, file);

    expect(await screen.findByText("Something went wrong.")).toBeInTheDocument();
  });

  it("saving the form never sends a logo field — the logo is managed by upload, not the settings PATCH", async () => {
    updateOrganization.mockResolvedValue(organization());
    renderOrgSettings(null);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(updateOrganization).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({
        settings: { accentColor: "", defaultTimezone: "", defaultLanguage: "" },
      }),
    );
  });
});
