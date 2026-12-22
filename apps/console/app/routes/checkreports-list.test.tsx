import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { CheckReport } from "../core/checklists/checkreports-api";
import type { ChecklistTemplate } from "../core/checklists/templates-api";
import type { Job } from "../core/jobs/jobs-api";
import CheckReportsList from "./checkreports-list";
import type { Route } from "./+types/checkreports-list";

const { exportCheckReportPDF, createCheckReport } = vi.hoisted(() => ({
  exportCheckReportPDF: vi.fn<(checkReportId: string) => Promise<{ jobId: string }>>(),
  createCheckReport: vi.fn(),
}));
vi.mock("../core/checklists/checkreports-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/checklists/checkreports-api")>()),
  exportCheckReportPDF,
  createCheckReport,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function reportFixture(overrides: Partial<CheckReport> = {}): CheckReport {
  return {
    id: "report-1",
    projectId: "project-1",
    checklistTemplateId: "template-1",
    version: 1,
    isCurrent: true,
    location: "Site A",
    isFinished: false,
    items: [],
    itemCount: 3,
    checkedCount: 0,
    passedCount: 0,
    ...overrides,
  };
}

function templateFixture(overrides: Partial<ChecklistTemplate> = {}): ChecklistTemplate {
  return {
    id: "template-1",
    organizationId: "org-1",
    rootUuid: "root-1",
    version: 1,
    isCurrent: true,
    name: "Foundations checklist",
    norm: "",
    isMaster: false,
    isArchived: false,
    items: [],
    itemCount: 3,
    ...overrides,
  };
}

function renderCheckReportsList(checkReports: CheckReport[], templates: ChecklistTemplate[] = [templateFixture()]) {
  const queryClient = new QueryClient();
  const props = {
    params: { orgId: "org-1", projectId: "project-1" },
    loaderData: { checkReports, templates },
  } as unknown as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <CheckReportsList {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("checkreports-list route — export from the list", () => {
  let fakeTab: { closed: boolean; close: () => void; location: { href: string }; document: { write: () => void; close: () => void } };

  beforeEach(() => {
    exportCheckReportPDF.mockReset();
    createCheckReport.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" }, document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports a report straight from the list, without opening its detail page first", async () => {
    exportCheckReportPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/report-1.pdf");

    renderCheckReportsList([reportFixture()]);

    // The row's own link to the detail page is unaffected by the export
    // control — they're siblings, not nested, so clicking the export
    // button never risks triggering navigation.
    expect(screen.getByRole("link", { name: /Foundations checklist/ })).toHaveAttribute(
      "href",
      "/orgs/org-1/projects/project-1/checkreports/report-1",
    );

    await userEvent.click(screen.getByRole("button", { name: "Export PDF" }));

    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(fakeTab.document.write).toHaveBeenCalledWith(expect.stringContaining("Generating your PDF"));
    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/report-1.pdf");
    });
    expect(exportCheckReportPDF).toHaveBeenCalledWith("report-1");
  });

  it("exports each report independently when there's more than one in the list", async () => {
    exportCheckReportPDF.mockImplementation((id: string) => Promise.resolve({ jobId: `job-${id}` }));
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/report.pdf");

    renderCheckReportsList([
      reportFixture({ id: "report-1", location: "Site A" }),
      reportFixture({ id: "report-2", location: "Site B" }),
    ]);

    const exportButtons = screen.getAllByRole("button", { name: "Export PDF" });
    expect(exportButtons).toHaveLength(2);

    await userEvent.click(exportButtons[1]);

    await vi.waitFor(() => {
      expect(exportCheckReportPDF).toHaveBeenCalledWith("report-2");
    });
  });
});
