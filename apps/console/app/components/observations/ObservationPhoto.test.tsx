import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObservationPhoto } from "./ObservationPhoto";

const { getMediaDownloadUrl } = vi.hoisted(() => ({
  getMediaDownloadUrl: vi.fn(),
}));
vi.mock("../../core/observations/media-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../core/observations/media-api")>()),
  getMediaDownloadUrl,
}));

function renderPhoto(props: Partial<ComponentProps<typeof ObservationPhoto>> = {}) {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <ObservationPhoto mediaId="media-1" {...props} />
    </QueryClientProvider>,
  );
}

describe("ObservationPhoto — per-photo location (Pro/Business plan feature)", () => {
  beforeEach(() => {
    getMediaDownloadUrl.mockReset();
    getMediaDownloadUrl.mockResolvedValue("https://example.test/photo.jpg");
  });

  it("shows a location pin with the coordinates when the asset carries a location", async () => {
    renderPhoto({ latitude: 40.7128, longitude: -74.006 });

    const link = await screen.findByRole("link");
    expect(link).toHaveAttribute("title", "40.71280, -74.00600");
  });

  it("shows no location pin when the asset has no location — Free plan, or mobile captured none", async () => {
    renderPhoto({ latitude: null, longitude: null });

    const link = await screen.findByRole("link");
    expect(link).not.toHaveAttribute("title");
  });
});
