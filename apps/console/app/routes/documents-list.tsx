import { useQuery } from "@tanstack/react-query";
import { Download, FileText, Plus, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { requireAuth } from "../core/auth/guards";
import { formatDateTime } from "../core/datetime/format";
import { useTimezone } from "../core/datetime/timezone";
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  getDocumentDownloadUrl,
  uploadDocument,
} from "../core/projects/documents-api";
import { projectDocumentsQuery } from "../core/projects/queries";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/documents-list";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Documents — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const documents = await queryClient.ensureQueryData(projectDocumentsQuery(params.projectId));
  return { documents };
}

const categoryBadgeVariant: Record<DocumentCategory, "neutral" | "primary" | "warning" | "success"> = {
  general: "neutral",
  legal: "primary",
  technical: "warning",
  administrative: "success",
  other: "neutral",
};

export default function DocumentsList({ params, loaderData }: Route.ComponentProps) {
  const { t, i18n } = useTranslation();
  const { projectId } = params;
  const timezone = useTimezone();
  const { data: documents } = useQuery({ ...projectDocumentsQuery(projectId), initialData: loaderData.documents });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("general");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (file === null) return;
    setIsUploading(true);
    setError(null);
    try {
      await uploadDocument(projectId, file, title, category);
      setTitle("");
      setCategory("general");
      setFile(null);
      setIsFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: projectDocumentsQuery(projectId).queryKey });
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDownload(mediaAssetId: string) {
    setError(null);
    try {
      const url = await getDocumentDownloadUrl(mediaAssetId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      setError(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">{t("documents.title")}</h1>
            <p className="text-sm text-muted">{t("documents.description")}</p>
          </div>
        </div>
        <Button onClick={() => setIsFormOpen((open) => !open)}>
          <Plus className="h-4 w-4" strokeWidth={2} />
          {t("documents.newDocument")}
        </Button>
      </div>

      {error !== null && <p className="mt-4 text-sm text-danger">{error}</p>}

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleUpload(e)}
          className="mt-4 max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("documents.documentTitle")}</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-fg">{t("documents.category")}</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`documents.categories.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="text-sm">
            <span className="font-medium text-fg">{t("documents.file")}</span>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-md border border-dashed border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-primary/40 hover:text-fg"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                {t("documents.chooseFile")}
              </button>
              <span className="text-xs text-muted">{file?.name ?? t("documents.noFileChosen")}</span>
              <input
                ref={fileInputRef}
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={isUploading || file === null}>
              {isUploading ? t("documents.uploading") : t("common.upload")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setIsFormOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}

      {documents.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted shadow-sm">
          {t("documents.noDocumentsYet")}
        </p>
      ) : (
        <ul className="mt-4 max-w-2xl space-y-2">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                <div>
                  <p className="text-sm font-medium text-fg">{doc.title}</p>
                  <p className="text-sm text-muted">
                    {t("documents.uploadedOn", { date: formatDateTime(doc.createdAt, timezone, i18n.language) })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={categoryBadgeVariant[doc.category]}>{t(`documents.categories.${doc.category}`)}</Badge>
                <Button type="button" variant="secondary" onClick={() => void handleDownload(doc.mediaAssetId)}>
                  <Download className="h-3.5 w-3.5" strokeWidth={2} />
                  {t("documents.download")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
