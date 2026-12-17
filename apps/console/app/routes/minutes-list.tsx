import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { createMinute } from "../core/minutes/minutes-api";
import { minutesQuery } from "../core/minutes/queries";
import { projectMembersQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/minutes-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Minutes — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [minutes, members] = await Promise.all([
    queryClient.ensureQueryData(minutesQuery(params.projectId)),
    queryClient.ensureQueryData(projectMembersQuery(params.projectId)),
  ]);
  return { minutes, members };
}

export default function MinutesList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: minutes } = useQuery({ ...minutesQuery(projectId), initialData: loaderData.minutes });
  const { data: members } = useQuery({ ...projectMembersQuery(projectId), initialData: loaderData.members });

  const [topic, setTopic] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  function toggleParticipant(userId: string) {
    setParticipantIds((ids) => (ids.includes(userId) ? ids.filter((id) => id !== userId) : [...ids, userId]));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    setError(null);
    try {
      const points = pointsText
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== "")
        .map((point) => ({ point, conclusion: "" }));
      const participants = members
        .filter((m) => participantIds.includes(m.userId))
        .map((m) => ({ userId: m.userId, organizationId: m.organizationId }));
      await createMinute(projectId, { topic, points, participants });
      setTopic("");
      setPointsText("");
      setParticipantIds([]);
      await queryClient.invalidateQueries({ queryKey: minutesQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${orgId}/projects/${projectId}`} className="underline">
        &larr; {t("common.back")}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{t("minutes.title")}</h1>
      {error !== null && <p className="text-danger">{error}</p>}

      <ul className="mt-4 max-w-lg space-y-2">
        {minutes.map((minute) => (
          <li key={minute.id} className="rounded-lg border border-border bg-surface px-3 py-2">
            <Link to={`/orgs/${orgId}/projects/${projectId}/minutes/${minute.id}`} className="underline">
              {minute.topic}
            </Link>
            {minute.isFinished && <span className="ml-2 text-sm text-muted">{t("minutes.finished")}</span>}
          </li>
        ))}
        {minutes.length === 0 && <p className="text-muted">{t("minutes.noMinutesYet")}</p>}
      </ul>

      <h2 className="mt-8 text-lg font-semibold text-fg">{t("minutes.newMinute")}</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="mt-2 max-w-sm space-y-3">
        <label className="block">
          {t("minutes.topic")}
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block">
          {t("minutes.pointsOneLine")}
          <textarea
            value={pointsText}
            onChange={(e) => setPointsText(e.target.value)}
            rows={4}
            className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <fieldset className="block">
          <legend>{t("minutes.participants")}</legend>
          {members.map((member) => (
            <label key={member.userId} className="mt-1 flex items-center gap-2">
              <input
                type="checkbox"
                checked={participantIds.includes(member.userId)}
                onChange={() => toggleParticipant(member.userId)}
              />
              {member.name} ({member.email})
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={isCreating} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50 disabled:pointer-events-none">
          {t("common.create")}
        </button>
      </form>
    </div>
  );
}
