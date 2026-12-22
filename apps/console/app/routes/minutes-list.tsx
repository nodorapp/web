import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { MinutePointsEditor } from "../components/minutes/MinutePointsEditor";
import { useToast } from "../components/ui/Toast";
import { ExportPdfButton } from "../components/jobs/ExportPdfButton";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { createMinute, exportMinutePDF } from "../core/minutes/minutes-api";
import { minutesQuery } from "../core/minutes/queries";
import { meQuery } from "../core/organizations/queries";
import { projectMembersQuery } from "../core/projects/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/minutes-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Minutes — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [minutes, members, me] = await Promise.all([
    queryClient.ensureQueryData(minutesQuery(params.projectId)),
    queryClient.ensureQueryData(projectMembersQuery(params.projectId)),
    queryClient.ensureQueryData(meQuery()),
  ]);
  return { minutes, members, me };
}

export default function MinutesList({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId } = params;
  const { data: minutes } = useQuery({ ...minutesQuery(projectId), initialData: loaderData.minutes });
  const { data: members } = useQuery({ ...projectMembersQuery(projectId), initialData: loaderData.members });
  const { data: me } = useQuery({ ...meQuery(), initialData: loaderData.me });

  const otherMembers = members.filter((m) => m.userId !== me.id);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [topic, setTopic] = useState("");
  const [points, setPoints] = useState<{ point: string; conclusion: string }[]>([]);
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);

  function toggleParticipant(userId: string) {
    setParticipantIds((ids) => (ids.includes(userId) ? ids.filter((id) => id !== userId) : [...ids, userId]));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      const trimmedPoints = points
        .map((p) => ({ point: p.point.trim(), conclusion: p.conclusion.trim() }))
        .filter((p) => p.point !== "");
      // The creator is always a participant, regardless of what's checked
      // below — they called this meeting, so leaving them off would be a
      // bug, not a choice the form should offer.
      const self = members.find((m) => m.userId === me.id);
      const participants = [
        ...(self !== undefined ? [{ userId: self.userId, organizationId: self.organizationId }] : []),
        ...members
          .filter((m) => m.userId !== me.id && participantIds.includes(m.userId))
          .map((m) => ({ userId: m.userId, organizationId: m.organizationId })),
      ];
      await createMinute(projectId, { topic, points: trimmedPoints, participants });
      setTopic("");
      setPoints([]);
      setParticipantIds([]);
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: minutesQuery(projectId).queryKey });
      toast.success(t("common.createdSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted">{t("minutes.description")}</p>
        <Button type="button" onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("minutes.newMinute")}
        </Button>
      </div>

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-4 max-w-lg space-y-3 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("minutes.topic")}</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <div className="text-sm">
            <span className="font-medium text-fg">{t("minutes.points")}</span>
            <div className="mt-1">
              <MinutePointsEditor points={points} onChange={setPoints} />
            </div>
          </div>
          <fieldset className="text-sm">
            <legend className="font-medium text-fg">{t("minutes.participants")}</legend>
            <label className="mt-2 flex items-center gap-2 text-muted">
              <input type="checkbox" checked disabled />
              {me.displayName} ({me.email})
              <Badge variant="neutral">{t("minutes.you")}</Badge>
            </label>
            {otherMembers.map((member) => (
              <label key={member.userId} className="mt-1.5 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={participantIds.includes(member.userId)}
                  onChange={() => toggleParticipant(member.userId)}
                />
                {member.name} ({member.email})
              </label>
            ))}
            <p className="mt-1.5 text-xs text-muted">{t("minutes.autoAddedHint")}</p>
          </fieldset>
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={isCreating}>
              {t("common.create")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}

      {minutes.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("minutes.noMinutesYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-lg space-y-2">
          {minutes.map((minute) => (
            <li
              key={minute.id}
              className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 shadow-sm transition-colors hover:border-primary/40 hover:bg-bg"
            >
              <Link
                to={`/orgs/${orgId}/projects/${projectId}/minutes/${minute.id}`}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <CalendarCheck className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium text-fg">{minute.topic}</span>
                    <Badge variant="neutral">v{minute.version}</Badge>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {t("minutes.participantCount", { count: minute.participantCount })}
                  </span>
                </span>
                <Badge variant={minute.isFinished ? "success" : "primary"}>
                  {minute.isFinished ? t("minutes.finished") : t("minutes.draft")}
                </Badge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
              </Link>
              <ExportPdfButton
                exportFn={() => exportMinutePDF(minute.id)}
                exportLabel={t("minutes.exportPdf")}
                exportingLabel={t("minutes.exporting")}
                downloadLabel={t("minutes.downloadPdf")}
                errorFallback={t("minutes.exportFailed")}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
