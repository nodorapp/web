// The one bordered-row shell both checklist screens build on: a template's
// item editor row (ChecklistItemsEditor) and a check report's filled item
// row (checkreport-detail.tsx) differ in content — an editable concept vs.
// a read-only one with pass/fail + comment — but should look like the same
// kind of list. Sharing this wrapper is what keeps them that way.
export function ChecklistItemCard({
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
