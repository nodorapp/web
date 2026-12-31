import { useQuery } from "@tanstack/react-query";
import { Calendar, Camera, Globe, MapPin, NotebookPen, Pencil, Smartphone, Upload, User } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { ListRowCard } from "../ui/ListRowCard";
import { AssetTypePhotoReport, AssetTypeStorageGB, isAtLimit } from "../../core/billing/billing-api";
import { entitlementsQuery } from "../../core/billing/queries";
import { formatDateTime } from "../../core/datetime/format";
import { useTimezone } from "../../core/datetime/timezone";
import { describeFailure, isAppFailure } from "../../core/http/app-failure";
import { uploadObservationPhoto } from "../../core/observations/media-api";
import {
  hideObservation,
  ObservationKind,
  updateObservation,
  type Observation,
} from "../../core/observations/observations-api";
import { observationMediaQuery, observationsQuery } from "../../core/observations/queries";
import { translateClassificationLabel } from "../../core/observations/classification-labels";
import type { ObservationClassification } from "../../core/observations/classifications-api";
import { queryClient } from "../../core/query-client";
import { ObservationPhoto } from "./ObservationPhoto";

/**
 * A whole observation — comment, classification, creator, timestamp,
 * photos — always visible, no click required: that was the point of
 * dropping the separate detail page. Only editing (comment,
 * classification, adding a photo, hiding) sits behind the Edit toggle,
 * since that's an occasional action, not something you need at a glance.
 */
export function ObservationRow({
  observation,
  orgId,
  projectId,
  classifications,
  creatorName,
  isSelected,
  onToggleSelect,
}: {
  observation: Observation;
  orgId: string;
  projectId: string;
  classifications: ObservationClassification[];
  creatorName: string;
  isSelected: boolean;
  onToggleSelect: () => void;
}) {
  const { t, i18n } = useTranslation();
  const timezone = useTimezone();
  const [isEditing, setIsEditing] = useState(false);
  const { data: media } = useQuery(observationMediaQuery(observation.id));
  const { data: entitlements } = useQuery(entitlementsQuery(orgId));
  const atPhotoLimit = isAtLimit(entitlements, AssetTypePhotoReport) || isAtLimit(entitlements, AssetTypeStorageGB);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [comment, setComment] = useState(observation.comment);
  const [classificationId, setClassificationId] = useState(observation.classificationId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const availablePhotos = (media ?? []).filter((asset) => asset.status === "available");
  const matchedClassification = classifications.find((c) => c.id === observation.classificationId);
  const classificationLabel = matchedClassification ? translateClassificationLabel(matchedClassification, t) : null;
  const createdAt = formatDateTime(observation.createdAt, timezone, i18n.language);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateObservation(observation.id, {
        comment,
        classificationId: classificationId !== "" ? classificationId : null,
      });
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
      setIsEditing(false);
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleHide() {
    setIsHiding(true);
    setError(null);
    try {
      await hideObservation(observation.id);
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsHiding(false);
    }
  }

  async function handleUploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file === undefined) return;
    setIsUploading(true);
    setError(null);
    try {
      await uploadObservationPhoto(observation.id, file);
      await queryClient.invalidateQueries({ queryKey: observationMediaQuery(observation.id).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current !== null) fileInputRef.current.value = "";
    }
  }

  return (
    <ListRowCard className={`p-5 ${isSelected ? "border-primary/50 ring-1 ring-primary/30" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-fg">
            {t("observations.observationNumber", { number: observation.sequenceNumber })}
          </span>
          <Badge variant="neutral">
            {observation.kind === ObservationKind.PhotoReport ? (
              <Camera className="h-3 w-3" strokeWidth={2} />
            ) : (
              <NotebookPen className="h-3 w-3" strokeWidth={2} />
            )}
            {observation.kind === ObservationKind.PhotoReport
              ? t("observations.kindPhotoReport")
              : t("observations.kindFieldNote")}
          </Badge>
          {classificationLabel !== null && <Badge variant="primary">{classificationLabel}</Badge>}
          <Badge variant="neutral">{observation.status}</Badge>
          <Badge variant={observation.createdFrom === "mobile" ? "success" : "neutral"}>
            {observation.createdFrom === "mobile" ? (
              <Smartphone className="h-3 w-3" strokeWidth={2} />
            ) : (
              <Globe className="h-3 w-3" strokeWidth={2} />
            )}
            {observation.createdFrom === "mobile" ? t("observations.fromMobile") : t("observations.fromWeb")}
          </Badge>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <label className="flex cursor-pointer items-center gap-1.5 text-sm text-muted select-none">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onToggleSelect}
              className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
            />
            {t("observations.select")}
          </label>
          <button
            type="button"
            onClick={() => setIsEditing((value) => !value)}
            className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg"
          >
            <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
            {t("common.edit")}
          </button>
        </div>
      </div>

      <p className="mt-2 whitespace-pre-wrap text-sm text-fg">
        {observation.comment !== "" ? observation.comment : t("observations.noComment")}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1">
          <User className="h-3.5 w-3.5" strokeWidth={2} />
          {creatorName}
        </span>
        <span className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
          {createdAt}
        </span>
        {observation.latitude !== null && observation.longitude !== null && (
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
            {t("observations.coordinates", {
              lat: observation.latitude.toFixed(5),
              lng: observation.longitude.toFixed(5),
            })}
          </span>
        )}
      </div>

      {availablePhotos.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {availablePhotos.map((asset) => (
            <ObservationPhoto
              key={asset.id}
              mediaId={asset.id}
              latitude={asset.latitude}
              longitude={asset.longitude}
              thumbnailJobId={asset.thumbnailJobId}
              sizeClassName="h-20 w-20"
            />
          ))}
        </div>
      )}

      {error !== null && <p className="mt-3 text-sm text-danger">{error}</p>}

      {isEditing && (
        <div className="mt-4 border-t border-border pt-4">
          <div>
            <span className="text-sm font-medium text-fg">{t("observations.photos")}</span>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || atPhotoLimit}
                className="flex h-20 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-xs text-muted transition-colors hover:border-primary/40 hover:text-fg disabled:opacity-50"
              >
                <Upload className="h-5 w-5" strokeWidth={2} />
                {isUploading ? t("observations.uploading") : t("observations.addPhoto")}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadPhoto(e)}
                className="hidden"
              />
            </div>
            {atPhotoLimit && (
              <p className="mt-2 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
                {t("observations.photoLimitReached")}{" "}
                <Link to={`/orgs/${orgId}/billing`} className="underline">
                  {t("common.upgradePlan")}
                </Link>
              </p>
            )}
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
            <label className="block text-sm">
              <span className="font-medium text-fg">{t("observations.comment")}</span>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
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
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={isSaving}>
                {t("common.save")}
              </Button>
              <button
                type="button"
                onClick={() => void handleHide()}
                disabled={isHiding}
                className="text-sm text-danger underline disabled:opacity-50"
              >
                {t("observations.hideObservation")}
              </button>
            </div>
          </form>
        </div>
      )}
    </ListRowCard>
  );
}
