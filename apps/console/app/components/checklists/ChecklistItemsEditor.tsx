import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ChecklistItemCard } from "./ChecklistItemCard";

// Replaces the old "one concept per line" textarea for authoring a
// template's items: a real list, so adding, reordering or removing one
// item doesn't mean carefully editing text around newlines. Concepts are
// kept as plain strings here (what the API takes) — editability and the
// move/remove controls are this component's own job, same list each item's
// index refers to.
export function ChecklistItemsEditor({
  items,
  onChange,
  disabled = false,
}: {
  items: string[];
  onChange: (items: string[]) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();

  function setItem(index: number, value: string) {
    onChange(items.map((item, i) => (i === index ? value : item)));
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <ChecklistItemCard key={index} className={disabled ? "" : "focus-within:border-primary/40"}>
            <div className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-right text-sm tabular-nums text-muted">{index + 1}.</span>
              <input
                value={item}
                onChange={(e) => setItem(index, e.target.value)}
                placeholder={t("checklists.itemPlaceholder")}
                disabled={disabled}
                className="min-w-0 flex-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg"
              />
              {!disabled && (
                <div className="flex shrink-0 items-center gap-1">
                  <div className="flex flex-col overflow-hidden rounded-md border border-border">
                    <button
                      type="button"
                      onClick={() => moveItem(index, -1)}
                      disabled={index === 0}
                      aria-label={t("checklists.moveItemUp")}
                      className="flex h-4 w-6 items-center justify-center text-muted hover:bg-bg hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(index, 1)}
                      disabled={index === items.length - 1}
                      aria-label={t("checklists.moveItemDown")}
                      className="flex h-4 w-6 items-center justify-center border-t border-border text-muted hover:bg-bg hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                    >
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    aria-label={t("checklists.removeItem")}
                    className="rounded-md p-1.5 text-muted hover:bg-danger/10 hover:text-danger"
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                </div>
              )}
            </div>
          </ChecklistItemCard>
        ))}
        {items.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted">
            {t("checklists.noItemsYet")}
          </p>
        )}
      </ul>

      {!disabled && (
        <button
          type="button"
          onClick={() => onChange([...items, ""])}
          className="mt-2 flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1.5 text-sm font-medium text-muted hover:border-primary hover:text-primary"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("checklists.addItem")}
        </button>
      )}
    </div>
  );
}
