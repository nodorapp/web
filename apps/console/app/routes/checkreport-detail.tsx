import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { fillCheckReportItem, finishCheckReport } from "../core/checklists/checkreports-api";
import { checkReportQuery, checkReportsQuery } from "../core/checklists/queries";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/checkreport-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Check report — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(checkReportQuery(params.checkReportId));
}

export default function CheckReportDetail({ params, loaderData }: Route.ComponentProps) {
  const { orgId, projectId, checkReportId } = params;
  const { data: report } = useQuery({ ...checkReportQuery(checkReportId), initialData: loaderData });

  const [error, setError] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  async function handleFill(itemId: string, passes: boolean | null, comment: string) {
    setSavingItemId(itemId);
    setError(null);
    try {
      await fillCheckReportItem(checkReportId, itemId, { passes, comment });
      await queryClient.invalidateQueries({ queryKey: checkReportQuery(checkReportId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleFinish() {
    setIsFinishing(true);
    setError(null);
    try {
      await finishCheckReport(checkReportId);
      await queryClient.invalidateQueries({ queryKey: checkReportQuery(checkReportId).queryKey });
      await queryClient.invalidateQueries({ queryKey: checkReportsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : "Something went wrong.");
    } finally {
      setIsFinishing(false);
    }
  }

  return (
    <main className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}/checkreports`} className="underline">
        &larr; Back
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{report.location !== "" ? report.location : "Check report"}</h1>
      <p className="text-sm text-slate-500">{report.isFinished ? "Finished" : "In progress"}</p>
      {error !== null && <p className="text-red-600">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-3">
        {report.items.map((item) => (
          <li key={item.id} className="rounded border px-3 py-2">
            <p className="font-medium">{item.concept}</p>
            <div className="mt-2 flex items-center gap-3">
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  name={`passes-${item.id}`}
                  checked={item.passes === true}
                  disabled={report.isFinished || savingItemId === item.id}
                  onChange={() => void handleFill(item.id, true, item.comment)}
                />
                Pass
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  name={`passes-${item.id}`}
                  checked={item.passes === false}
                  disabled={report.isFinished || savingItemId === item.id}
                  onChange={() => void handleFill(item.id, false, item.comment)}
                />
                Fail
              </label>
            </div>
            <input
              defaultValue={item.comment}
              placeholder="Comment"
              disabled={report.isFinished}
              onBlur={(e) => {
                if (e.target.value !== item.comment) void handleFill(item.id, item.passes, e.target.value);
              }}
              className="mt-2 block w-full rounded border px-2 py-1 text-sm"
            />
          </li>
        ))}
        {report.items.length === 0 && <p className="text-slate-600">No items.</p>}
      </ul>

      {!report.isFinished && (
        <button
          type="button"
          onClick={() => void handleFinish()}
          disabled={isFinishing}
          className="mt-6 rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50"
        >
          Finish check report
        </button>
      )}
    </main>
  );
}
