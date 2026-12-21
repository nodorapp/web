import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { ObservationClassification } from "../core/observations/classifications-api";
import type { Job } from "../core/jobs/jobs-api";
import type { OrgMember } from "../core/organizations/members-api";
import ObservationsList from "./observations-list";
import type { Route } from "./+types/observations-list";

const { exportObservationsPDF, createObservation } = vi.hoisted(() => ({
  exportObservationsPDF: vi.fn<() => Promise<{ jobId: string }>>(),
  createObservation: vi.fn(),
}));
vi.mock("../core/observations/observations-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/observations/observations-api")>()),
  exportObservationsPDF,
  createObservation,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function renderObservationsList() {
  const queryClient = new QueryClient();
  const loaderData: {
    observations: never[];
    classifications: ObservationClassification[];
    members: OrgMember[];
  } = { observations: [], classifications: [], members: [] };
  const props = {
    params: { orgId: "org-1", projectId: "project-1" },
    loaderData,
  } as unknown as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <ObservationsList {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("observations-list route — PDF export (ADR-0044)", () => {
  let fakeTab: { closed: boolean; close: () => void; location: { href: string } };

  beforeEach(() => {
    exportObservationsPDF.mockReset();
    createObservation.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens a tab on click and redirects it once the job completes", async () => {
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/project-1-observations.pdf");

    renderObservationsList();

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(window.open).toHaveBeenCalledWith("", "_blank");

    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/project-1-observations.pdf");
    });
    expect(exportObservationsPDF).toHaveBeenCalledWith("project-1");
    expect(getJobDownloadUrl).toHaveBeenCalledWith("job-1");
  });

  it("falls back to a download link if the tab could not be pre-opened", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/project-1-observations.pdf");

    renderObservationsList();

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    const downloadLink = await screen.findByRole("link", { name: /Download PDF/ });
    expect(downloadLink).toHaveAttribute("href", "https://example.test/project-1-observations.pdf");
    expect(downloadLink).toHaveAttribute("target", "_blank");
  });

  it("closes the pending tab and shows an error toast when the job fails", async () => {
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "failed", errorMessage: "rendering blew up" }));

    renderObservationsList();

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(await screen.findByText("rendering blew up")).toBeInTheDocument();
    expect(fakeTab.close).toHaveBeenCalled();
  });
});
