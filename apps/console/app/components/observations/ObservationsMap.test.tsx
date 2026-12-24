import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Observation } from "../../core/observations/observations-api";
import { ObservationsMap } from "./ObservationsMap";

const { listObservationMedia } = vi.hoisted(() => ({
  listObservationMedia: vi.fn(),
}));
vi.mock("../../core/observations/media-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../core/observations/media-api")>()),
  listObservationMedia,
}));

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

function renderMap(observations: Observation[], hasPhotoLocation: boolean) {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ObservationsMap orgId="org-1" observations={observations} hasPhotoLocation={hasPhotoLocation} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ObservationsMap", () => {
  beforeEach(() => {
    listObservationMedia.mockReset();
    listObservationMedia.mockResolvedValue([]);
  });

  it("shows a placeholder when nothing has a location yet", () => {
    renderMap([observationFixture()], false);
    expect(screen.getByText("No observation locations yet.")).toBeInTheDocument();
  });

  it("plots observation locations (every plan) and shows the photo-location upsell when not entitled", () => {
    renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], false);

    expect(screen.queryByText("No observation locations yet.")).not.toBeInTheDocument();
    expect(screen.getByText("Observation location")).toBeInTheDocument();
    expect(screen.getByText("Photo location")).toBeInTheDocument();
    expect(screen.getByText(/upgrade to Pro or Business/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Upgrade your plan" })).toHaveAttribute("href", "/orgs/org-1/billing");
  });

  it("hides the upsell once the org is entitled to photo_location", () => {
    renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], true);

    expect(screen.queryByText(/upgrade to Pro or Business/)).not.toBeInTheDocument();
  });

  it("never fetches photo media when the org isn't entitled, to avoid wasted requests", () => {
    renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], false);
    expect(listObservationMedia).not.toHaveBeenCalled();
  });
});
