// A single stacked progress bar (passed / failed / pending item counts
// across a project's current check reports) plus a legend that repeats
// every value as text — color never carries the only signal, per the
// three states each needing their own direct label.
export function ComplianceMeter({
  passed,
  failed,
  pending,
  labels,
}: {
  passed: number;
  failed: number;
  pending: number;
  labels: { passed: string; failed: string; pending: string };
}) {
  const total = passed + failed + pending;
  const widthOf = (n: number) => (total === 0 ? 0 : (n / total) * 100);

  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-bg">
        {passed > 0 && <div className="h-full rounded-full bg-success" style={{ width: `${widthOf(passed)}%` }} />}
        {failed > 0 && <div className="h-full rounded-full bg-danger" style={{ width: `${widthOf(failed)}%` }} />}
        {pending > 0 && <div className="h-full rounded-full bg-muted/40" style={{ width: `${widthOf(pending)}%` }} />}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
          <dt className="text-muted">{labels.passed}</dt>
          <dd className="font-medium text-fg">{passed}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden="true" />
          <dt className="text-muted">{labels.failed}</dt>
          <dd className="font-medium text-fg">{failed}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-muted/40" aria-hidden="true" />
          <dt className="text-muted">{labels.pending}</dt>
          <dd className="font-medium text-fg">{pending}</dd>
        </div>
      </dl>
    </div>
  );
}
