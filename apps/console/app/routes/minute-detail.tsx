import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { finishMinute, signMinute } from "../core/minutes/minutes-api";
import { minuteQuery } from "../core/minutes/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/minute-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Minute — Nodora Console" }];
}

export function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  return queryClient.ensureQueryData(minuteQuery(params.minuteId));
}

export default function MinuteDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId, minuteId } = params;
  const { data: minute } = useQuery({ ...minuteQuery(minuteId), initialData: loaderData });

  const [error, setError] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isSigning, setIsSigning] = useState(false);

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: minuteQuery(minuteId).queryKey });
  }

  async function handleFinish() {
    setIsFinishing(true);
    setError(null);
    try {
      await finishMinute(minuteId);
      await refresh();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsFinishing(false);
    }
  }

  async function handleSign() {
    setIsSigning(true);
    setError(null);
    try {
      await signMinute(minuteId);
      await refresh();
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSigning(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}/minutes`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{minute.topic}</h1>
      <p className="text-sm text-muted">{minute.isFinished ? t("minutes.finished") : t("minutes.draft")}</p>
      {error !== null && <p className="text-danger">{error}</p>}

      <h2 className="mt-6 text-lg font-semibold text-fg">{t("minutes.points")}</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {minute.points.map((p, i) => (
          <li key={i} className="rounded-lg border border-border bg-surface px-3 py-2">
            <p>{p.point}</p>
            {p.conclusion !== "" && <p className="text-sm text-muted">{p.conclusion}</p>}
          </li>
        ))}
        {minute.points.length === 0 && <p className="text-muted">{t("minutes.noPointsYet")}</p>}
      </ul>

      <h2 className="mt-6 text-lg font-semibold text-fg">{t("minutes.participants")}</h2>
      <ul className="mt-2 max-w-lg space-y-2">
        {minute.participants.map((p) => (
          <li key={p.userId} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2">
            <span>
              {p.name} ({p.email})
            </span>
            <span className="text-sm text-muted">{p.signed ? t("minutes.signed") : t("minutes.notSigned")}</span>
          </li>
        ))}
        {minute.participants.length === 0 && <p className="text-muted">{t("minutes.noParticipantsYet")}</p>}
      </ul>

      <div className="mt-6 flex gap-4">
        {!minute.isFinished && (
          <button type="button" onClick={() => void handleFinish()} disabled={isFinishing} className="underline disabled:opacity-50">
            {t("minutes.finishMinute")}
          </button>
        )}
        <button type="button" onClick={() => void handleSign()} disabled={isSigning} className="underline disabled:opacity-50">
          {t("minutes.signAsMyself")}
        </button>
      </div>
    </div>
  );
}
