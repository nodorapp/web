import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/ui/Toast";
import type { ObservationClassification } from "../core/observations/classifications-api";
import type { Job } from "../core/jobs/jobs-api";
import type { Observation } from "../core/observations/observations-api";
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

const { uploadObservationPhoto } = vi.hoisted(() => ({
  uploadObservationPhoto: vi.fn(),
}));
vi.mock("../core/observations/media-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/observations/media-api")>()),
  uploadObservationPhoto,
}));

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn<() => Promise<Job>>(),
  getJobDownloadUrl: vi.fn<() => Promise<string>>(),
}));
vi.mock("../core/jobs/jobs-api", () => ({ getJob, getJobDownloadUrl }));

const { listEntitlements } = vi.hoisted(() => ({
  listEntitlements: vi.fn(),
}));
vi.mock("../core/billing/billing-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../core/billing/billing-api")>()),
  listEntitlements,
}));

beforeEach(() => {
  listEntitlements.mockReset();
  listEntitlements.mockResolvedValue([]);
});

function job(overrides: Partial<Job> = {}): Job {
  return { id: "job-1", status: "completed", errorMessage: "", ...overrides };
}

function observationFixture(overrides: Partial<Observation> = {}): Observation {
  return {
    id: "obs-1",
    projectId: "project-1",
    sequenceNumber: 1,
    kind: "field_note",
    comment: "Crack near column B3",
    classificationId: null,
    latitude: null,
    longitude: null,
    status: "open",
    isHidden: false,
    createdFrom: "web",
    createdBy: "user-1",
    createdAt: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

function renderObservationsList(observations: Observation[] = []) {
  const queryClient = new QueryClient();
  const loaderData: {
    observations: Observation[];
    classifications: ObservationClassification[];
    members: OrgMember[];
  } = { observations, classifications: [], members: [] };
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
  let fakeTab: { closed: boolean; close: () => void; location: { href: string }; document: { write: () => void; close: () => void } };

  beforeEach(() => {
    exportObservationsPDF.mockReset();
    createObservation.mockReset();
    getJob.mockReset();
    getJobDownloadUrl.mockReset();

    fakeTab = { closed: false, close: vi.fn(), location: { href: "" }, document: { write: vi.fn(), close: vi.fn() } };
    vi.spyOn(window, "open").mockReturnValue(fakeTab as unknown as Window);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is disabled until an observation is checked, then exports just the checked ones", async () => {
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/project-1-observations.pdf");

    renderObservationsList([observationFixture({ id: "obs-1" }), observationFixture({ id: "obs-2", sequenceNumber: 2 })]);

    const exportButton = screen.getByRole("button", { name: /Export PDF/ });
    expect(exportButton).toBeDisabled();

    const checkboxes = screen.getAllByRole("checkbox", { name: "Select" });
    await userEvent.click(checkboxes[0]);
    expect(exportButton).toBeEnabled();

    await userEvent.click(exportButton);

    expect(window.open).toHaveBeenCalledWith("", "_blank");
    // The tab shows a loading page immediately, never a blank window
    // while the job is still running.
    expect(fakeTab.document.write).toHaveBeenCalledWith(expect.stringContaining("Generating your PDF"));
    await vi.waitFor(() => {
      expect(fakeTab.location.href).toBe("https://example.test/project-1-observations.pdf");
    });
    expect(exportObservationsPDF).toHaveBeenCalledWith("project-1", ["obs-1"]);
    expect(getJobDownloadUrl).toHaveBeenCalledWith("job-1");
  });

  it("'select all' checks every currently-filtered observation, not ones hidden by search", async () => {
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));

    renderObservationsList([
      observationFixture({ id: "obs-1", comment: "crack in beam" }),
      observationFixture({ id: "obs-2", sequenceNumber: 2, comment: "roof leak" }),
    ]);

    await userEvent.type(screen.getByPlaceholderText("Search observations…"), "crack");
    await userEvent.click(screen.getByRole("button", { name: "Select all" }));
    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(exportObservationsPDF).toHaveBeenCalledWith("project-1", ["obs-1"]);
  });

  it("falls back to a download link if the tab could not be pre-opened", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "completed" }));
    getJobDownloadUrl.mockResolvedValue("https://example.test/project-1-observations.pdf");

    renderObservationsList([observationFixture()]);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select" }));
    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    const downloadLink = await screen.findByRole("link", { name: /Download PDF/ });
    expect(downloadLink).toHaveAttribute("href", "https://example.test/project-1-observations.pdf");
    expect(downloadLink).toHaveAttribute("target", "_blank");
  });

  it("closes the pending tab and shows an error toast when the job fails", async () => {
    exportObservationsPDF.mockResolvedValue({ jobId: "job-1" });
    getJob.mockResolvedValue(job({ status: "failed", errorMessage: "rendering blew up" }));

    renderObservationsList([observationFixture()]);
    await userEvent.click(screen.getByRole("checkbox", { name: "Select" }));
    await userEvent.click(screen.getByRole("button", { name: /Export PDF/ }));

    expect(await screen.findByText("rendering blew up")).toBeInTheDocument();
    expect(fakeTab.close).toHaveBeenCalled();
  });
});

describe("observations-list route — search", () => {
  it("matches by comment, classification, or creator name", async () => {
    renderObservationsList([
      observationFixture({ id: "obs-1", comment: "crack in beam", createdBy: "user-1" }),
      observationFixture({ id: "obs-2", sequenceNumber: 2, comment: "roof leak", createdBy: "user-2" }),
    ]);

    const search = screen.getByPlaceholderText("Search observations…");

    await userEvent.type(search, "crack");
    expect(screen.getByText("crack in beam")).toBeInTheDocument();
    expect(screen.queryByText("roof leak")).not.toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, "nothing matches this");
    expect(screen.getByText("No observations match your search.")).toBeInTheDocument();
  });
});

describe("observations-list route — create with a photo", () => {
  beforeEach(() => {
    createObservation.mockReset();
    uploadObservationPhoto.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function openFormAndAttachAPhoto() {
    renderObservationsList();
    await userEvent.click(screen.getByRole("button", { name: /New observation/ }));
    const file = new File(["fake-bytes"], "crack.jpg", { type: "image/jpeg" });
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput === null) throw new Error("file input not found");
    // Mirror a real <input type="file">: reading .files after .value has
    // been reset to "" must see it already emptied. A naive handler that
    // reads e.target.files lazily inside a setState updater (called on a
    // later render, after the handler's own synchronous `value = ""` reset
    // already ran) would see an empty FileList here and silently drop the
    // picked file — this is the exact bug this test guards against.
    let currentFiles: File[] = [file];
    Object.defineProperty(fileInput, "files", { get: () => currentFiles, configurable: true });
    Object.defineProperty(fileInput, "value", { set: () => { currentFiles = []; }, configurable: true });
    fireEvent.change(fileInput);
    expect(screen.getByText("crack.jpg")).toBeInTheDocument();
  }

  it("creates the observation and uploads the attached photo", async () => {
    createObservation.mockResolvedValue({ id: "obs-1" });
    uploadObservationPhoto.mockResolvedValue({ id: "media-1", mimeType: "image/jpeg", sizeBytes: 10, status: "available" });

    await openFormAndAttachAPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    await vi.waitFor(() => {
      expect(uploadObservationPhoto).toHaveBeenCalledWith("obs-1", expect.any(File));
    });
    expect(await screen.findByText("Created.")).toBeInTheDocument();
    // The form closes and resets as soon as the observation itself is
    // created — it doesn't wait on the photo upload the user can't see.
    expect(screen.queryByText("crack.jpg")).not.toBeInTheDocument();
  });

  it("keeps the created observation and surfaces a specific error if the photo fails to attach, instead of staying silent", async () => {
    createObservation.mockResolvedValue({ id: "obs-1" });
    uploadObservationPhoto.mockRejectedValue({ kind: "connection" });

    await openFormAndAttachAPhoto();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText(/photo failed to attach/)).toBeInTheDocument();
    // The observation was still created — the form is closed/reset, not
    // left open as if nothing happened (which is what used to make this
    // failure look silent).
    expect(screen.queryByText("crack.jpg")).not.toBeInTheDocument();
    expect(createObservation).toHaveBeenCalledTimes(1);
  });
});

describe("observations-list route — kind (Field note / Photo report)", () => {
  beforeEach(() => {
    createObservation.mockReset();
    uploadObservationPhoto.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a field note when no photo is attached", async () => {
    createObservation.mockResolvedValue({ id: "obs-1" });
    renderObservationsList();

    await userEvent.click(screen.getByRole("button", { name: /New observation/ }));
    expect(screen.getByText("Field note")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(createObservation).toHaveBeenCalledWith(
      "project-1",
      expect.objectContaining({ kind: "field_note" }),
    );
  });

  it("creates a photo report once a photo is attached — never a choice the user makes directly", async () => {
    createObservation.mockResolvedValue({ id: "obs-1" });
    uploadObservationPhoto.mockResolvedValue({ id: "media-1", mimeType: "image/jpeg", sizeBytes: 10, status: "available" });
    renderObservationsList();

    await userEvent.click(screen.getByRole("button", { name: /New observation/ }));
    const file = new File(["fake-bytes"], "crack.jpg", { type: "image/jpeg" });
    const fileInput = document.querySelector('input[type="file"]');
    if (fileInput === null) throw new Error("file input not found");
    Object.defineProperty(fileInput, "files", { get: () => [file], configurable: true });
    fireEvent.change(fileInput);

    expect(screen.getByText("Photo report")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(createObservation).toHaveBeenCalledWith(
      "project-1",
      expect.objectContaining({ kind: "photo_report" }),
    );
  });

  it("shows the kind badge on an existing observation's card", () => {
    renderObservationsList([
      observationFixture({ id: "obs-1", kind: "field_note" }),
      observationFixture({ id: "obs-2", sequenceNumber: 2, kind: "photo_report" }),
    ]);

    expect(screen.getByText("Field note")).toBeInTheDocument();
    expect(screen.getByText("Photo report")).toBeInTheDocument();
  });
});

describe("observations-list route — proactive plan-limit enforcement", () => {
  it("disables the add-photo button and shows an upgrade link once the photo limit is reached", async () => {
    listEntitlements.mockResolvedValue([
      { assetType: "photo_report", limit: 50, used: 50, allowed: false },
      { assetType: "storage_gb", limit: 1, used: 0.2, allowed: true },
    ]);

    renderObservationsList([observationFixture()]);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));

    const addPhotoButton = await screen.findByRole("button", { name: "Add photo" });
    expect(addPhotoButton).toBeDisabled();
    const limitMessage = screen.getByText(/photo or storage limit/);
    expect(limitMessage).toBeInTheDocument();
    // Scoped to the limit message's own paragraph: the map's own, separate
    // upgrade upsell (also "Upgrade your plan", also /billing) renders
    // elsewhere on this page for a Free-plan org, so an unscoped query
    // would match more than one link.
    expect(within(limitMessage.closest("p")!).getByRole("link", { name: "Upgrade your plan" })).toHaveAttribute(
      "href",
      "/orgs/org-1/billing",
    );
  });

  it("leaves the add-photo button enabled when under the plan's limits", async () => {
    listEntitlements.mockResolvedValue([{ assetType: "photo_report", limit: 50, used: 3, allowed: true }]);

    renderObservationsList([observationFixture()]);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));

    const addPhotoButton = await screen.findByRole("button", { name: "Add photo" });
    expect(addPhotoButton).toBeEnabled();
    expect(screen.queryByText(/photo or storage limit/)).not.toBeInTheDocument();
  });
});
