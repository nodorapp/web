import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ListRowCard } from "../ui/ListRowCard";

export interface MinutePointInput {
  point: string;
  conclusion: string;
}

// A real list for authoring a minute's agenda points, each with its own
// conclusion — replaces the old "one point per line" textarea, which had
// nowhere to put a conclusion at all. Mirrors ChecklistItemsEditor's
// row/move/remove pattern, with a second field per row.
export function MinutePointsEditor({
  points,
  onChange,
}: {
  points: MinutePointInput[];
  onChange: (points: MinutePointInput[]) => void;
}) {
  const { t } = useTranslation();

  function setPoint(index: number, fields: Partial<MinutePointInput>) {
    onChange(points.map((p, i) => (i === index ? { ...p, ...fields } : p)));
  }

  function removePoint(index: number) {
    onChange(points.filter((_, i) => i !== index));
  }

  function movePoint(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= points.length) return;
    const next = [...points];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div>
      <ul className="space-y-2">
        {points.map((p, index) => (
          <ListRowCard key={index} className="focus-within:border-primary/40">
            <div className="flex items-start gap-3">
              <span className="w-5 shrink-0 pt-1.5 text-right text-sm tabular-nums text-muted">{index + 1}.</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <textarea
                  value={p.point}
                  onChange={(e) => setPoint(index, { point: e.target.value })}
                  placeholder={t("minutes.pointPlaceholder")}
                  rows={2}
                  className="block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <textarea
                  value={p.conclusion}
                  onChange={(e) => setPoint(index, { conclusion: e.target.value })}
                  placeholder={t("minutes.conclusionPlaceholder")}
                  rows={2}
                  className="block w-full rounded-md border border-border bg-bg px-2.5 py-1.5 text-sm text-muted focus:border-primary focus:bg-surface focus:text-fg focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <div className="flex flex-col overflow-hidden rounded-md border border-border">
                  <button
                    type="button"
                    onClick={() => movePoint(index, -1)}
                    disabled={index === 0}
                    aria-label={t("minutes.movePointUp")}
                    className="flex h-4 w-6 items-center justify-center text-muted hover:bg-bg hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePoint(index, 1)}
                    disabled={index === points.length - 1}
                    aria-label={t("minutes.movePointDown")}
                    className="flex h-4 w-6 items-center justify-center border-t border-border text-muted hover:bg-bg hover:text-fg disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removePoint(index)}
                  aria-label={t("minutes.removePoint")}
                  className="rounded-md p-1.5 text-muted hover:bg-danger/10 hover:text-danger"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          </ListRowCard>
        ))}
        {points.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted">
            {t("minutes.noPointsYet")}
          </p>
        )}
      </ul>

      <button
        type="button"
        onClick={() => onChange([...points, { point: "", conclusion: "" }])}
        className="mt-2 flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1.5 text-sm font-medium text-muted hover:border-primary hover:text-primary"
      >
        <Plus className="h-4 w-4" strokeWidth={2} />
        {t("minutes.addPoint")}
      </button>
    </div>
  );
}
