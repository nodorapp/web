import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { Job } from "../core/jobs/jobs-api";
import type { Minute } from "../core/minutes/minutes-api";
import type { Profile } from "../core/organizations/profile-api";
import MinutesList from "./minutes-list";
import type { Route } from "./+types/minutes-list";

const { exportMinutePDF, createMinute } = vi.hoisted(() => ({
  exportMinutePDF: vi.fn<() => Promise<{ jobId: string }>>(),
  createMinute: vi.fn(),
}));
vi.mock("../core/minutes/minutes-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/minutes/minutes-api")>()),
  exportMinutePDF,
  createMinute,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function minuteFixture(overrides: Partial<Minute> = {}): Minute {
  return {
    id: "minute-1",
    projectId: "project-1",
    version: 1,
    isCurrent: true,
    topic: "Weekly sync",
    isFinished: false,
    points: [],
    participants: [],
    participantCount: 1,
    ...overrides,
  };
}

function meFixture(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "user-1",
    email: "me@example.test",
    displayName: "Me",
    phone: "",
    avatarUrl: "",
    currentOrganizationId: "org-1",
    timezone: "",
    isPlatformAdmin: false,
    ...overrides,
  };
}

function renderMinutesList(minutes: Minute[]) {
  const queryClient = new QueryClient();
  const props = {
    params: { orgId: "org-1", projectId: "project-1" },
    loaderData: { minutes, members: [], me: meFixture() },
  } as unknown as Route.ComponentProps;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <MinutesList {...props} />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("minutes-list route — export from the list", () => {
  let fakeTab: { closed: boolean; close: () => void; location: { href: string }; document: { write: () => void; close: () => void } };

  beforeEach(() => {
    exportMinutePDF.mockReset();
    createMinute.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" }, document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports a minute straight from the list, without opening its detail page first", async () => {
    exportMinutePDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/minute-1.pdf");

    renderMinutesList([minuteFixture()]);

    // The row's own link to the detail page is unaffected by the export
    // control — they're siblings, not nested, so clicking the export
    // button never risks triggering navigation.
    expect(screen.getByRole("link", { name: /Weekly sync/ })).toHaveAttribute(
      "href",
      "/orgs/org-1/projects/project-1/minutes/minute-1",
    );

    await userEvent.click(screen.getByRole("button", { name: "Export PDF" }));

    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(fakeTab.document.write).toHaveBeenCalledWith(expect.stringContaining("Generating your PDF"));
    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/minute-1.pdf");
    });
    expect(exportMinutePDF).toHaveBeenCalledWith("minute-1");
  });
});
