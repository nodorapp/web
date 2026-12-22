import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJobDownloadUrl } from "./jobs-api";
import { jobQuery } from "./queries";

// Written into the pre-opened tab the instant it opens, so there's
// something other than a blank white window during the several seconds
// the export job takes — plain inline styles, since this document never
// loads the app's own stylesheet. Redirected away once the job completes.
const LOADING_PAGE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Generating your PDF…</title>
<style>
  :root { color-scheme: light dark; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #44403c;
    background: #fafaf9;
  }
  @media (prefers-color-scheme: dark) {
    body { color: #d6d3d1; background: #1c1917; }
  }
  .spinner {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 3px solid currentColor;
    border-top-color: transparent;
    opacity: 0.6;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  p { margin: 0; font-size: 14px; }
</style>
</head>
<body>
  <div class="spinner"></div>
  <p>Generating your PDF…</p>
</body>
</html>`;

/**
 * Drives a PDF-export job (ADR-0044) from click to an opened tab, shared by
 * every route that exports one (checklists, minutes, ...).
 *
 * The tab is opened synchronously inside the triggering click — still tied
 * to that user gesture, so browsers never block it — then redirected to
 * the real download URL once the job completes; by then the job has taken
 * seconds, long past the point a fresh `window.open(url)` call would still
 * count as gesture-triggered and risk being silently blocked. Redirecting
 * an already-open window isn't subject to that at all.
 */
export function useJobPdfExport(exportFn: () => Promise<{ jobId: string }>, onJobFailed: (message: string) => void) {
  const [exportJobId, setExportJobId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  // Kept only as a fallback link for the rare case window.open("", ...)
  // itself returned null (e.g. a stricter popup setting) — normally the
  // pending tab is redirected directly and this is never shown.
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const pendingTabRef = useRef<Window | null>(null);

  const { data: exportJob } = useQuery({
    ...jobQuery(exportJobId ?? ""),
    enabled: exportJobId !== null,
  });

  useEffect(() => {
    if (exportJob?.status !== "completed") return;
    let cancelled = false;
    void getJobDownloadUrl(exportJob.id)
      .then((url) => {
        if (cancelled) return;
        if (pendingTabRef.current && !pendingTabRef.current.closed) {
          pendingTabRef.current.location.href = url;
        } else {
          setDownloadUrl(url);
        }
      })
      .catch(() => {
        if (cancelled) return;
        pendingTabRef.current?.close();
        onJobFailed("");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportJob?.status, exportJob?.id]);

  useEffect(() => {
    if (exportJob?.status === "failed") {
      pendingTabRef.current?.close();
      onJobFailed(exportJob.errorMessage);
      setExportJobId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportJob?.status]);

  async function exportPdf() {
    setIsExporting(true);
    setDownloadUrl(null);
    // Opened synchronously, inside this click handler, so it's tied to a
    // real user gesture and never blocked — the job itself takes seconds,
    // long after a fresh window.open(url) call then would no longer
    // count as gesture-triggered.
    const pendingTab = window.open("", "_blank");
    // A bare about:blank tab for the several seconds the job takes reads
    // as "this is broken", not "this is working" — write an explicit
    // loading page into it immediately so there's never a blank window.
    pendingTab?.document.write(LOADING_PAGE_HTML);
    pendingTab?.document.close();
    pendingTabRef.current = pendingTab;
    try {
      const { jobId } = await exportFn();
      setExportJobId(jobId);
    } catch (err) {
      pendingTab?.close();
      throw err;
    } finally {
      setIsExporting(false);
    }
  }

  const isPolling = exportJobId !== null && exportJob?.status !== "completed" && exportJob?.status !== "failed";

  return { isExporting, isPolling, downloadUrl, exportPdf };
}
