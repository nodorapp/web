import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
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

const { getJob, getJobDownloadUrl } = vi.hoisted(() => ({
  getJob: vi.fn(),
  getJobDownloadUrl: vi.fn(),
}));
vi.mock("../../core/jobs/jobs-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../core/jobs/jobs-api")>()),
  getJob,
  getJobDownloadUrl,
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

describe("ObservationPhoto — thumbnail (media_thumbnail_generate job)", () => {
  beforeEach(() => {
    getMediaDownloadUrl.mockReset();
    getMediaDownloadUrl.mockResolvedValue("https://example.test/original.jpg");
    getJob.mockReset();
    getJobDownloadUrl.mockReset();
  });

  // alt="" is deliberate (the photo is decorative/redundant next to its
  // own surrounding context) but it also removes the <img> from the
  // accessibility tree, so these query the DOM directly rather than by
  // role — no ARIA "img" role exists here to find.

  it("uses the full-resolution original when there is no thumbnail job", async () => {
    const { container } = renderPhoto({ thumbnailJobId: null });

    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/original.jpg"));
    expect(getJob).not.toHaveBeenCalled();
  });

  it("falls back to the original while the thumbnail job is still processing", async () => {
    getJob.mockResolvedValue({ id: "job-1", status: "processing", errorMessage: "" });
    const { container } = renderPhoto({ thumbnailJobId: "job-1" });

    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/original.jpg"));
    expect(getJob).toHaveBeenCalled();
    expect(getJobDownloadUrl).not.toHaveBeenCalled();
  });

  it("switches to the thumbnail once its job completes", async () => {
    getJob.mockResolvedValue({ id: "job-1", status: "completed", errorMessage: "" });
    getJobDownloadUrl.mockResolvedValue("https://example.test/thumbnail.jpg");
    const { container } = renderPhoto({ thumbnailJobId: "job-1" });

    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/thumbnail.jpg"));
  });
});
