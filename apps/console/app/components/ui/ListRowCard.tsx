// The one bordered-row shell every "list of similar rows" screen builds
// on — a checklist template's item editor row, a check report's filled
// item row, a minute's point editor row — so screens that are
// conceptually the same kind of list (editable or read-only) look like it
// too, without each one styling its own <li>.
export function ListRowCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <li className={`rounded-lg border border-border bg-surface px-3 py-2 transition-colors ${className}`}>
      {children}
    </li>
  );
}
