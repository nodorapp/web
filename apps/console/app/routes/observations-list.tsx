import { useQuery } from "@tanstack/react-query";
import { Download, FileDown, FileText, Plus, Search, Settings2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { ObservationRow } from "../components/observations/ObservationRow";
import { ObservationsMap } from "../components/observations/ObservationsMap";
import { requireAuth } from "../core/auth/guards";
import { FeaturePhotoLocation, planHasFeature } from "../core/billing/billing-api";
import { plansQuery, subscriptionQuery } from "../core/billing/queries";
import { formatDateTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { useJobPdfExport } from "../core/jobs/useJobPdfExport";
import { translateClassificationLabel } from "../core/observations/classification-labels";
import { uploadObservationPhoto } from "../core/observations/media-api";
import {
  createObservation,
  exportObservationsPDF,
  ObservationKind,
  type Observation,
} from "../core/observations/observations-api";
import { observationClassificationsQuery, observationMediaQuery, observationsQuery } from "../core/observations/queries";
import { orgMembersQuery } from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observations-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observations — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [observations, classifications, members] = await Promise.all([
    queryClient.ensureQueryData(observationsQuery(params.projectId)),
    queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
    queryClient.ensureQueryData(orgMembersQuery(params.orgId)),
  ]);
  return { observations, classifications, members };
}

export default function ObservationsList({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const timezone = useTimezone();
  const { orgId, projectId } = params;
  const { data: observations } = useQuery({ ...observationsQuery(projectId), initialData: loaderData.observations });
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(orgId),
    initialData: loaderData.classifications,
  });
  const { data: members } = useQuery({ ...orgMembersQuery(orgId), initialData: loaderData.members });
  const { data: plans } = useQuery(plansQuery());
  const { data: subscription } = useQuery(subscriptionQuery(orgId));
  const currentPlan = plans?.find((p) => p.id === subscription?.planId);
  const hasPhotoLocation = planHasFeature(currentPlan, FeaturePhotoLocation);
  const creatorNames = new Map(members.map((m) => [m.userId, m.name !== "" ? m.name : m.email]));
  const classificationLabels = new Map(classifications.map((c) => [c.id, translateClassificationLabel(c, t)]));

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [classificationId, setClassificationId] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const toast = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const { isExporting, isPolling: isExportPolling, downloadUrl, exportPdf } = useJobPdfExport(
    () => exportObservationsPDF(projectId, Array.from(selectedIds)),
    (message) => toast.error(message || t("observations.exportFailed")),
  );

  // Drop any selected id that no longer corresponds to a visible
  // observation (hidden, or removed from this page's data some other
  // way) — otherwise a stale id could sit in the export's selection with
  // no way for the user to see or deselect it.
  useEffect(() => {
    const visibleIds = new Set(observations.filter((o) => !o.isHidden).map((o) => o.id));
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => visibleIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [observations]);

  function toggleSelect(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function matchesSearch(observation: Observation): boolean {
    const query = search.trim().toLowerCase();
    if (query === "") return true;
    const classificationLabel = classificationLabels.get(observation.classificationId ?? "") ?? "";
    const creatorName = creatorNames.get(observation.createdBy) ?? observation.createdBy;
    const createdAt = formatDateTime(observation.createdAt, timezone, i18n.language);
    return [observation.comment, classificationLabel, creatorName, createdAt].some((field) =>
      field.toLowerCase().includes(query),
    );
  }

  async function handleExportPDF() {
    try {
      await exportPdf();
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  function handlePickPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    // Read the FileList before resetting e.target.value below — React calls
    // the setPhotos updater during a later render pass, by which point
    // e.target.files would already be the empty list that the reset leaves
    // behind if read there instead.
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    setPhotos((current) => [...current, ...picked]);
  }

  function removePhoto(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    let observationId: string;
    try {
      const created = await createObservation(projectId, {
        kind: photos.length === 0 ? ObservationKind.FieldNote : ObservationKind.PhotoReport,
        comment,
        classificationId: classificationId !== "" ? classificationId : null,
      });
      observationId = created.id;
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsCreating(false);
      return;
    }

    // The observation itself exists now — close and reset the form, and
    // let it show up in the list, regardless of whether its photos (below)
    // upload cleanly. Treating photo attachment as part of the same
    // all-or-nothing step as creation would leave the user staring at an
    // unchanged form with no sign anything happened if a photo failed,
    // and retrying "Create" would create a duplicate observation.
    const pendingPhotos = photos;
    setComment("");
    setClassificationId("");
    setPhotos([]);
    setIsFormOpen(false);
    setIsCreating(false);
    await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });

    if (pendingPhotos.length === 0) {
      toast.success(t("common.createdSuccessfully"));
      return;
    }

    const results = await Promise.allSettled(pendingPhotos.map((file) => uploadObservationPhoto(observationId, file)));
    const failedCount = results.filter((r) => r.status === "rejected").length;
    await queryClient.invalidateQueries({ queryKey: observationMediaQuery(observationId).queryKey });
    if (failedCount === 0) {
      toast.success(t("common.createdSuccessfully"));
    } else {
      toast.error(t("observations.photoUploadFailed", { count: failedCount, failed: failedCount, total: pendingPhotos.length }));
    }
  }

  const visible = observations.filter((o) => !o.isHidden);
  const filtered = visible.filter(matchesSearch);

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">{t("observations.title")}</h1>
            <p className="text-sm text-muted">{t("observations.description")}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            to={`/orgs/${orgId}/observation-classifications`}
            className="flex items-center gap-1.5 text-sm text-muted underline hover:text-fg"
          >
            <Settings2 className="h-3.5 w-3.5" strokeWidth={2} />
            {t("observations.manageClassifications")}
          </Link>
          {downloadUrl !== null ? (
            // Only reached if useJobPdfExport's own pre-opened tab somehow
            // couldn't be opened — the normal path redirects that tab
            // directly once the job completes, with no second click needed.
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-fg transition-colors hover:bg-bg"
            >
              <Download className="h-4 w-4" strokeWidth={2} />
              {t("observations.downloadPdf")}
            </a>
          ) : (
            <Button
              variant="secondary"
              type="button"
              onClick={() => void handleExportPDF()}
              disabled={selectedIds.size === 0 || isExporting || isExportPolling}
              title={selectedIds.size === 0 ? t("observations.selectAtLeastOne") : undefined}
            >
              <FileDown className="h-4 w-4" strokeWidth={2} />
              {isExporting || isExportPolling
                ? t("observations.exporting")
                : t("observations.exportPdfWithCount", { count: selectedIds.size })}
            </Button>
          )}
          <Button onClick={() => setIsFormOpen((open) => !open)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            {t("observations.newObservation")}
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isFormOpen && (
            <form
              onSubmit={(e) => void handleCreate(e)}
              className="max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm"
            >
              <label className="block text-sm">
                <span className="font-medium text-fg">{t("observations.comment")}</span>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={2}
                  autoFocus
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-fg">{t("observations.classification")}</span>
                <select
                  value={classificationId}
                  onChange={(e) => setClassificationId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">{t("observations.noClassification")}</option>
                  {classifications.map((c) => (
                    <option key={c.id} value={c.id}>
                      {translateClassificationLabel(c, t)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="text-sm">
                <span className="font-medium text-fg">{t("observations.photos")}</span>
                <p className="mt-0.5 text-xs text-muted">
                  {photos.length === 0 ? t("observations.kindFieldNote") : t("observations.kindPhotoReport")}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {photos.map((file, index) => (
                    <span
                      key={`${file.name}-${index}`}
                      className="flex items-center gap-1 rounded-md border border-border bg-bg px-2 py-1 text-xs text-fg"
                    >
                      {file.name}
                      <button type="button" onClick={() => removePhoto(index)} className="text-muted hover:text-danger">
                        <X className="h-3 w-3" strokeWidth={2} />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isCreating}
                    className="flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-primary/40 hover:text-fg disabled:pointer-events-none disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                    {t("observations.addPhoto")}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePickPhotos}
                    className="hidden"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? t("observations.uploading") : t("common.create")}
                </Button>
                <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          )}

          {visible.length === 0 ? (
            <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
              {t("observations.noObservationsYet")}
            </p>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3 shadow-sm">
                <div className="relative min-w-[12rem] flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    strokeWidth={2}
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("observations.search")}
                    className="w-full rounded-md border border-border bg-bg py-1.5 pl-8 pr-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {selectedIds.size > 0 && (
                    <Badge variant="primary">{t("observations.selectedCount", { count: selectedIds.size })}</Badge>
                  )}
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => setSelectedIds(new Set(filtered.map((o) => o.id)))}
                  >
                    {t("observations.selectAll")}
                  </Button>
                  <Button variant="ghost" type="button" onClick={() => setSelectedIds(new Set())}>
                    {t("observations.clearSelection")}
                  </Button>
                </div>
              </div>

              {filtered.length === 0 ? (
                <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
                  {t("observations.noSearchResults")}
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {filtered.map((observation) => (
                    <ObservationRow
                      key={observation.id}
                      observation={observation}
                      orgId={orgId}
                      projectId={projectId}
                      classifications={classifications}
                      creatorName={creatorNames.get(observation.createdBy) ?? observation.createdBy}
                      isSelected={selectedIds.has(observation.id)}
                      onToggleSelect={() => toggleSelect(observation.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>

        {visible.length > 0 && (
          <div>
            <h2 className="text-sm font-medium text-fg">{t("observations.map")}</h2>
            <div className="mt-2">
              <ObservationsMap orgId={orgId} observations={visible} hasPhotoLocation={hasPhotoLocation} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
