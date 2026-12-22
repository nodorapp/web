import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { Minute } from "../core/minutes/minutes-api";
import type { Job } from "../core/jobs/jobs-api";
import MinuteDetail from "./minute-detail";
import type { Route } from "./+types/minute-detail";

const { exportMinutePDF, finishMinute, signMinute, createMinuteVersion } = vi.hoisted(() => ({
  exportMinutePDF: vi.fn<() => Promise<{ jobId: string }>>(),
  finishMinute: vi.fn<() => Promise<void>>(),
  signMinute: vi.fn<() => Promise<void>>(),
  createMinuteVersion: vi.fn(),
}));
vi.mock("../core/minutes/minutes-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/minutes/minutes-api")>()),
  exportMinutePDF,
  finishMinute,
  signMinute,
  createMinuteVersion,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

function minute(overrides: Partial<Minute> = {}): Minute {
  return {
    id: "minute-1",
    projectId: "project-1",
    version: 1,
    isCurrent: true,
    topic: "Weekly sync",
    isFinished: false,
    points: [{ point: "Schedule review", conclusion: "On track" }],
    participants: [{ userId: "user-1", email: "a@b.com", name: "Ana", organizationId: "org-1", signed: false }],
    participantCount: 1,
    ...overrides,
  };
}

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function renderMinuteDetail(loaderData: Minute) {
  const queryClient = new QueryClient();
  const props = {
    params: { orgId: "org-1", projectId: "project-1", minuteId: loaderData.id },
    loaderData,
  } as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <MinuteDetail {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("minute-detail route — PDF export (ADR-0044)", () => {
  let fakeTab: { closed: boolean; close: () => void; location: { href: string }; document: { write: () => void; close: () => void } };

  beforeEach(() => {
    exportMinutePDF.mockReset();
    finishMinute.mockReset();
    signMinute.mockReset();
    createMinuteVersion.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" }, document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens a tab on click (not after the job resolves) and redirects it once the job completes", async () => {
    exportMinutePDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/minute-1.pdf");

    renderMinuteDetail(minute());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    // window.open happens synchronously inside the click, before the job
    // (or even its POST) has resolved — this is what keeps it from being
    // treated as an untrusted, blockable popup.
    expect(window.open).toHaveBeenCalledWith("", "_blank");

    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/minute-1.pdf");
    });
    expect(exportMinutePDF).toHaveBeenCalledWith("minute-1");
    expect(getJobDownloadUrl).toHaveBeenCalledWith("job-1");
    expect(screen.queryByRole("link", { name: /Download PDF/ })).not.toBeInTheDocument();
  });

  it("falls back to a download link if the tab could not be pre-opened", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    exportMinutePDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/minute-1.pdf");

    renderMinuteDetail(minute());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    const downloadLink = await screen.findByRole("link", { name: /Download PDF/ });
    expect(downloadLink).toHaveAttribute("href", "https://example.test/minute-1.pdf");
    expect(downloadLink).toHaveAttribute("target", "_blank");
  });

  it("closes the pending tab and shows an error toast when the job fails", async () => {
    exportMinutePDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "failed", errorMessage: "rendering blew up" }));

    renderMinuteDetail(minute());

    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(await screen.findByText("rendering blew up")).toBeInTheDocument();
    expect(fakeTab.close).toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /Download PDF/ })).not.toBeInTheDocument();
  });
});
