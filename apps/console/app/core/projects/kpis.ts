import type { ObservationClassification } from "../observations/classifications-api";
import type { Observation } from "../observations/observations-api";
import type { CheckReport } from "../checklists/checkreports-api";
import type { Minute } from "../minutes/minutes-api";

export interface ClassificationBreakdown {
  id: string;
  label: string;
  count: number;
}

export interface ObservationsSummary {
  open: number;
  closed: number;
  byClassification: ClassificationBreakdown[];
}

// Keeps the chart to a fixed, readable number of bars — a 6th-and-beyond
// classification folds into a single "Other" row instead of growing the
// chart (and its color legend) without bound; see ADR-0051's own
// "no unbounded lists in a KPI view" reasoning for organizations.
const MAX_CLASSIFICATION_ROWS = 5;

/** listObservations returns every observation including hidden ones (the
 * repository applies no is_hidden filter — observations-list.tsx filters
 * client-side for the same reason), so a hidden observation has to be
 * excluded here too or a moderated-away entry would still count. */
export function summarizeObservations(
  observations: Observation[],
  classifications: ObservationClassification[],
  noClassificationLabel: string,
  otherLabel: string,
): ObservationsSummary {
  const visible = observations.filter((o) => !o.isHidden);
  const open = visible.filter((o) => o.status === "open").length;
  const closed = visible.filter((o) => o.status === "closed").length;

  const labelById = new Map(classifications.map((c) => [c.id, c.label]));
  const counts = new Map<string, number>();
  for (const o of visible) {
    const key = o.classificationId ?? "none";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const rows = [...counts.entries()]
    .map(([id, count]) => ({
      id,
      label: id === "none" ? noClassificationLabel : (labelById.get(id) ?? noClassificationLabel),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const top = rows.slice(0, MAX_CLASSIFICATION_ROWS);
  const restCount = rows.slice(MAX_CLASSIFICATION_ROWS).reduce((sum, r) => sum + r.count, 0);
  const byClassification = restCount > 0 ? [...top, { id: "other", label: otherLabel, count: restCount }] : top;

  return { open, closed, byClassification };
}

export interface CheckReportsSummary {
  totalReports: number;
  finishedReports: number;
  passed: number;
  failed: number;
  pending: number;
}

// listCheckReports already scopes to is_current AND NOT is_archived
// server-side (checklists/postgres/repository.go), so every report here
// is a live, current one — nothing left to filter before summing.
export function summarizeCheckReports(reports: CheckReport[]): CheckReportsSummary {
  let passed = 0;
  let failed = 0;
  let pending = 0;
  for (const r of reports) {
    passed += r.passedCount;
    failed += r.checkedCount - r.passedCount;
    pending += r.itemCount - r.checkedCount;
  }
  return {
    totalReports: reports.length,
    finishedReports: reports.filter((r) => r.isFinished).length,
    passed,
    failed,
    pending,
  };
}

export interface MinutesSummary {
  total: number;
  finished: number;
  draft: number;
}

// Same as above: listMinutes already scopes to is_current server-side.
export function summarizeMinutes(minutes: Minute[]): MinutesSummary {
  const finished = minutes.filter((m) => m.isFinished).length;
  return { total: minutes.length, finished, draft: minutes.length - finished };
}
