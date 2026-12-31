import type { ClassificationBreakdown } from "../../core/projects/kpis";

// Plain HTML bars rather than a Chart.js chart: at most six rows (the
// "Other" bucket caps it — see kpis.ts), each already carrying its own
// text label and count, so a legend/color-per-category would add a
// second encoding for information the direct labels already give.
export function ObservationClassificationBars({ rows }: { rows: ClassificationBreakdown[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-3">
          <span className="w-28 shrink-0 truncate text-sm text-fg" title={row.label}>
            {row.label}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
          <span className="w-6 shrink-0 text-right text-sm font-medium text-fg">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}
