import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  describe("not entitled (Free)", () => {
    it("shows the map upsell instead of any map, even with located observations", () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], false);

      expect(screen.getByText("See observations and photos on a map")).toBeInTheDocument();
      expect(screen.getByText(/Upgrade to Pro or Business/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Upgrade your plan" })).toHaveAttribute("href", "/orgs/org-1/billing");
    });

    it("never shows the Observations/Images tabs", () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], false);

      expect(screen.queryByRole("button", { name: "Observations" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Images" })).not.toBeInTheDocument();
    });

    it("never fetches photo media", () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], false);
      expect(listObservationMedia).not.toHaveBeenCalled();
    });
  });

  describe("entitled (Pro/Business)", () => {
    it("defaults to the Observations tab and shows a placeholder when nothing has a location yet", () => {
      renderMap([observationFixture()], true);
      expect(screen.getByText("No observation locations yet.")).toBeInTheDocument();
    });

    it("plots observation locations on the default tab", () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], true);
      expect(screen.queryByText("No observation locations yet.")).not.toBeInTheDocument();
    });

    it("never fetches photo media before the Images tab is opened", () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], true);
      expect(listObservationMedia).not.toHaveBeenCalled();
    });

    it("fetches and plots photo locations once the Images tab is opened", async () => {
      listObservationMedia.mockResolvedValue([
        { id: "media-1", owner_type: "observation", owner_id: "obs-1", mime_type: "image/jpeg", size_bytes: 1, status: "available", latitude: 1, longitude: 2 },
      ]);
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], true);

      await userEvent.click(screen.getByRole("button", { name: "Images" }));

      expect(listObservationMedia).toHaveBeenCalledWith("obs-1");
      await waitFor(() => expect(screen.queryByText("No photo locations yet.")).not.toBeInTheDocument());
    });

    it("shows a photo-specific placeholder on the Images tab when nothing is located yet", async () => {
      renderMap([observationFixture({ latitude: 40.7128, longitude: -74.006 })], true);

      await userEvent.click(screen.getByRole("button", { name: "Images" }));

      expect(await screen.findByText("No photo locations yet.")).toBeInTheDocument();
    });
  });
});
