import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { CheckReport } from "../core/checklists/checkreports-api";
import type { Job } from "../core/jobs/jobs-api";
import CheckReportDetail from "./checkreport-detail";
import type { Route } from "./+types/checkreport-detail";

const { exportCheckReportPDF, fillCheckReportItem, finishCheckReport } = vi.hoisted(() => ({
  exportCheckReportPDF: vi.fn<() => Promise<{ jobId: string }>>(),
  fillCheckReportItem: vi.fn(),
  finishCheckReport: vi.fn<() => Promise<void>>(),
}));
vi.mock("../core/checklists/checkreports-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/checklists/checkreports-api")>()),
  exportCheckReportPDF,
  fillCheckReportItem,
  finishCheckReport,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

function report(overrides: Partial<CheckReport> = {}): CheckReport {
  return {
    id: "report-1",
    projectId: "project-1",
    checklistTemplateId: "template-1",
    version: 1,
    isCurrent: true,
    location: "Site A",
    isFinished: false,
    items: [{ id: "item-1", concept: "Foundations", passes: null, comment: "" }],
    itemCount: 1,
    checkedCount: 0,
    passedCount: 0,
    ...overrides,
  };
}

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function renderCheckReportDetail(loaderData: CheckReport) {
  const queryClient = new QueryClient();
  const props = {
    params: { orgId: "org-1", projectId: "project-1", checkReportId: loaderData.id },
    loaderData,
  } as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <CheckReportDetail {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("checkreport-detail route — PDF export (ADR-0044)", () => {
  let fakeTab: { closed: boolean; close: () => void; location: { href: string }; document: { write: () => void; close: () => void } };

  beforeEach(() => {
    exportCheckReportPDF.mockReset();
    fillCheckReportItem.mockReset();
    finishCheckReport.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" }, document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens a tab on click (not after the job resolves) and redirects it once the job completes", async () => {
    exportCheckReportPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/report-1.pdf");

    renderCheckReportDetail(report());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    // window.open happens synchronously inside the click, before the job
    // (or even its POST) has resolved — this is what keeps it from being
    // treated as an untrusted, blockable popup.
    expect(window.open).toHaveBeenCalledWith("", "_blank");

    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/report-1.pdf");
    });
    expect(exportCheckReportPDF).toHaveBeenCalledWith("report-1");
    expect(getJobDownloadUrl).toHaveBeenCalledWith("job-1");
    expect(screen.queryByRole("link", { name: /Download PDF/ })).not.toBeInTheDocument();
  });

  it("falls back to a download link if the tab could not be pre-opened", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    exportCheckReportPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/report-1.pdf");

    renderCheckReportDetail(report());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    const downloadLink = await screen.findByRole("link", { name: /Download PDF/ });
    expect(downloadLink).toHaveAttribute("href", "https://example.test/report-1.pdf");
    expect(downloadLink).toHaveAttribute("target", "_blank");
  });

  it("closes the pending tab and shows an error toast when the job fails", async () => {
    exportCheckReportPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "failed", errorMessage: "rendering blew up" }));

    renderCheckReportDetail(report());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(await screen.findByText("rendering blew up")).toBeInTheDocument();
    expect(fakeTab.close).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /Download PDF/ })).not.toBeInTheDocument();
  });
});
