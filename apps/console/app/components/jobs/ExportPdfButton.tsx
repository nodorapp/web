import { Download, FileDown } from "lucide-react";
import { useJobPdfExport } from "../../core/jobs/useJobPdfExport";
import { useToast } from "../ui/Toast";
import { describeFailure, isAppFailure } from "../../core/http/app-failure";

/**
 * A standalone PDF-export action for a list row — lets a user export a
 * check report or minute without opening it first. Sits next to (not
 * inside) the row's own Link, so clicking it never navigates.
 */
export function ExportPdfButton({
  exportFn,
  exportLabel,
  exportingLabel,
  downloadLabel,
  errorFallback,
}: {
  exportFn: () => Promise<{ jobId: string }>;
  exportLabel: string;
  exportingLabel: string;
  downloadLabel: string;
  errorFallback: string;
}) {
  const toast = useToast();
  const { isExporting, isPolling, downloadUrl, exportPdf } = useJobPdfExport(exportFn, (message) =>
    toast.error(message || errorFallback),
  );

  async function handleClick() {
    try {
      await exportPdf();
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : errorFallback);
    }
  }

  if (downloadUrl !== null) {
    // Only reached if useJobPdfExport's own pre-opened tab somehow
    // couldn't be opened — the normal path redirects that tab directly
    // once the job completes, with no second click needed.
    return (
      <a
        href={downloadUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title={downloadLabel}
        aria-label={downloadLabel}
        className="inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-surface p-1.5 text-muted transition-colors hover:bg-bg hover:text-fg"
      >
        <Download className="h-4 w-4" strokeWidth={2} />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void handleClick();
      }}
      disabled={isExporting || isPolling}
      title={isExporting || isPolling ? exportingLabel : exportLabel}
      aria-label={isExporting || isPolling ? exportingLabel : exportLabel}
      className="inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-surface p-1.5 text-muted transition-colors hover:bg-bg hover:text-fg disabled:pointer-events-none disabled:opacity-50"
    >
      <FileDown className="h-4 w-4" strokeWidth={2} />
    </button>
  );
}
