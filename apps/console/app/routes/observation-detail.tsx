import { useQuery } from "@tanstack/react-query";
import { Globe, MapPin, Smartphone, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { ObservationPhoto } from "../components/observations/ObservationPhoto";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { requireAuth } from "../core/auth/guards";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { uploadObservationPhoto } from "../core/observations/media-api";
import { hideObservation, updateObservation } from "../core/observations/observations-api";
import {
  observationClassificationsQuery,
  observationMediaQuery,
  observationQuery,
  observationsQuery,
} from "../core/observations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/observation-detail";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Observation — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [observation, classifications, media] = await Promise.all([
    queryClient.ensureQueryData(observationQuery(params.observationId)),
    queryClient.ensureQueryData(observationClassificationsQuery(params.orgId)),
    queryClient.ensureQueryData(observationMediaQuery(params.observationId)),
  ]);
  return { observation, classifications, media };
}

export default function ObservationDetail({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { orgId, projectId, observationId } = params;
  const { data: observation } = useQuery({ ...observationQuery(observationId), initialData: loaderData.observation });
  const { data: classifications } = useQuery({
    ...observationClassificationsQuery(orgId),
    initialData: loaderData.classifications,
  });
  const { data: media } = useQuery({ ...observationMediaQuery(observationId), initialData: loaderData.media });
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [comment, setComment] = useState(observation.comment);
  const [classificationId, setClassificationId] = useState(observation.classificationId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  async function handleUploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file === undefined) return;
    setIsUploading(true);
    setError(null);
    try {
      await uploadObservationPhoto(observationId, file);
      await queryClient.invalidateQueries({ queryKey: observationMediaQuery(observationId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current !== null) fileInputRef.current.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await updateObservation(observationId, {
        comment,
        classificationId: classificationId !== "" ? classificationId : null,
      });
      await queryClient.invalidateQueries({ queryKey: observationQuery(observationId).queryKey });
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
      await hideObservation(observationId);
      await queryClient.invalidateQueries({ queryKey: observationsQuery(projectId).queryKey });
      void navigate(`/orgs/${orgId}/projects/${projectId}/observations`, { replace: true });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsHiding(false);
    }
  }

  return (
    <>
      <Link
        to={`/orgs/${orgId}/projects/${projectId}/observations`}
        className="text-sm text-muted underline hover:text-fg"
      >
        &larr; {t("projectDetail.observations")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">
          {t("observations.observationNumber", { number: observation.sequenceNumber })}
        </h1>
        <Badge variant="neutral">{observation.status}</Badge>
        {/* created_from + coordinates are the "proof of real field work"
            signal for org/project admins: a mobile observation carries real
            GPS, a web one is a desk entry and generally won't. */}
        <Badge variant={observation.createdFrom === "mobile" ? "success" : "neutral"}>
          {observation.createdFrom === "mobile" ? (
            <Smartphone className="h-3 w-3" strokeWidth={2} />
          ) : (
            <Globe className="h-3 w-3" strokeWidth={2} />
          )}
          {observation.createdFrom === "mobile" ? t("observations.fromMobile") : t("observations.fromWeb")}
        </Badge>
      </div>
      {observation.latitude !== null && observation.longitude !== null && (
        <p className="mt-1 flex items-center gap-1 text-sm text-muted">
          <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
          {t("observations.coordinates", {
            lat: observation.latitude.toFixed(5),
            lng: observation.longitude.toFixed(5),
          })}
        </p>
      )}
      {error !== null && <p className="mt-2 text-sm text-danger">{error}</p>}

      <div className="mt-4">
        <span className="text-sm font-medium text-fg">{t("observations.photos")}</span>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {media
            .filter((asset) => asset.status === "available")
            .map((asset) => (
              <ObservationPhoto key={asset.id} mediaId={asset.id} />
            ))}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-xs text-muted transition-colors hover:border-primary/40 hover:text-fg disabled:opacity-50"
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
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 max-w-sm space-y-3">
        <label className="block text-sm">
          <span className="font-medium text-fg">{t("observations.comment")}</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={4}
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
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={isSaving}>
          {t("common.save")}
        </Button>
      </form>

      <button
        type="button"
        onClick={() => void handleHide()}
        disabled={isHiding}
        className="mt-4 text-sm text-danger underline disabled:opacity-50"
      >
        {t("observations.hideObservation")}
      </button>
    </>
  );
}
