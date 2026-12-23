import { colors } from "@nodora/ui/tokens";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ImageOff, Palette, Settings, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { useToast } from "../components/ui/Toast";
import { requireAuth } from "../core/auth/guards";
import { supportedLanguages, type SupportedLanguage } from "../core/i18n/i18n";
import { describeFailure, isAppFailure } from "../core/http/app-failure";
import {
  deleteOrganization,
  updateOrganization,
  uploadOrganizationLogo,
} from "../core/organizations/organizations-api";
import {
  myOrgPermissionsQuery,
  orgLogoQuery,
  organizationQuery,
  organizationsQuery,
} from "../core/organizations/queries";
import { queryClient } from "../core/query-client";
import type { Route } from "./+types/org-settings";

// Every IANA zone (same source as TimezoneSwitcher) plus every language
// this console ships a translation for — both lists get a leading "no
// default" option, since an org-level default is optional.
const allTimezones: string[] = Intl.supportedValuesOf("timeZone");
const languageLabels: Record<SupportedLanguage, string> = { en: "EN", es: "ES", pt: "PT" };

// The console's own --color-primary (packages/ui/src/tokens.css) — what
// the native color picker shows before an org has picked anything, since
// <input type="color"> needs a valid #rrggbb value, never "". The PDF
// export's own default accent (worker/src/worker/pdf/branding.py) was
// the same value as of ADR-0046/0047 (blue, then olive); that file lives
// in a separate repo and wasn't updated here — worth checking it still
// matches.
const FALLBACK_ACCENT = colors.light.primary;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function meta(_: Route.MetaArgs) {
  return [{ title: "Organization Settings — Nodora Console" }];
}

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  requireAuth();
  const [organization, permissions, logoUrl] = await Promise.all([
    queryClient.ensureQueryData(organizationQuery(params.orgId)),
    queryClient.ensureQueryData(myOrgPermissionsQuery(params.orgId)),
    queryClient.ensureQueryData(orgLogoQuery(params.orgId)),
  ]);
  return { organization, permissions, logoUrl };
}

export default function OrgSettings({ params, loaderData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { data: organization } = useQuery({
    ...organizationQuery(params.orgId),
    initialData: loaderData.organization,
  });
  const { data: permissions } = useQuery({
    ...myOrgPermissionsQuery(params.orgId),
    initialData: loaderData.permissions,
  });
  const { data: logoUrl } = useQuery({
    ...orgLogoQuery(params.orgId),
    initialData: loaderData.logoUrl,
  });
  const canUpdate = permissions.includes("organization.update");
  const canDelete = permissions.includes("organization.delete");
  const navigate = useNavigate();
  const [name, setName] = useState(organization.name);
  const [taxId, setTaxId] = useState(organization.taxId);
  const [accentColor, setAccentColor] = useState(organization.settings.accentColor);
  const [defaultTimezone, setDefaultTimezone] = useState(organization.settings.defaultTimezone);
  const [defaultLanguage, setDefaultLanguage] = useState(organization.settings.defaultLanguage);
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  async function handleLogoFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      await uploadOrganizationLogo(params.orgId, file);
      await queryClient.invalidateQueries({ queryKey: orgLogoQuery(params.orgId).queryKey });
      toast.success(t("orgSettings.logoUpdated"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsUploadingLogo(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateOrganization(params.orgId, {
        name,
        taxId,
        settings: { accentColor, defaultTimezone, defaultLanguage },
      });
      await queryClient.invalidateQueries({ queryKey: organizationQuery(params.orgId).queryKey });
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      toast.success(t("common.savedSuccessfully"));
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    setConfirmingDelete(false);
    setIsDeleting(true);
    try {
      await deleteOrganization(params.orgId);
      await queryClient.invalidateQueries({ queryKey: organizationsQuery().queryKey });
      toast.success(t("common.deletedSuccessfully"));
      void navigate("/organizations", { replace: true });
    } catch (err: unknown) {
      toast.error(isAppFailure(err) ? describeFailure(err) : t("common.somethingWentWrong"));
      setIsDeleting(false);
    }
  }

  return (
    <div className="p-8">
      <Link to={`/orgs/${params.orgId}`} className="text-sm text-muted underline hover:text-fg">
        &larr; {t("common.back")}
      </Link>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Settings className="h-5 w-5" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("orgSettings.title")}</h1>
          <p className="text-sm text-muted">{t("orgSettings.description")}</p>
        </div>
      </div>

      {canUpdate ? (
        <form onSubmit={(e) => void handleSave(e)}>
          <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-fg">{t("orgSettings.general")}</h2>
            <div className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-muted">{t("common.name")}</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
              <label className="block text-sm">
                <span className="text-muted">{t("orgSettings.taxId")}</span>
                <input
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
          </div>

          <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
              <Palette className="h-4 w-4" strokeWidth={2} />
              {t("orgSettings.branding")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("orgSettings.brandingDescription")}</p>
            <div className="mt-3 space-y-3">
              <div className="block text-sm">
                <span className="text-muted">{t("orgSettings.logo")}</span>
                <div className="mt-1 flex items-center gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-bg">
                    {logoUrl !== null ? (
                      <img
                        src={logoUrl}
                        alt={t("orgSettings.logo")}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <ImageOff className="h-5 w-5 text-muted" strokeWidth={1.5} />
                    )}
                  </div>
                  <div>
                    <input
                      ref={logoFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      onChange={(e) => void handleLogoFileSelected(e)}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isUploadingLogo}
                      onClick={() => logoFileInputRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" strokeWidth={2} />
                      {isUploadingLogo
                        ? t("orgSettings.uploadingLogo")
                        : logoUrl !== null
                          ? t("orgSettings.changeLogo")
                          : t("orgSettings.uploadLogo")}
                    </Button>
                    {logoUrl === null && (
                      <p className="mt-1 text-xs text-muted">{t("orgSettings.noLogo")}</p>
                    )}
                  </div>
                </div>
              </div>
              <label className="block text-sm">
                <span className="text-muted">{t("orgSettings.accentColor")}</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={HEX_COLOR_PATTERN.test(accentColor) ? accentColor : FALLBACK_ACCENT}
                    onChange={(e) => setAccentColor(e.target.value)}
                    aria-label={t("orgSettings.accentColor")}
                    className="h-9 w-9 shrink-0 cursor-pointer rounded-md border border-border bg-surface p-1"
                  />
                  <input
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    placeholder="#6366f1"
                    className="block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </label>
            </div>
          </div>

          <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-fg">{t("orgSettings.orgDefaults")}</h2>
            <p className="mt-1 text-sm text-muted">{t("orgSettings.orgDefaultsDescription")}</p>
            <div className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-muted">{t("orgSettings.defaultTimezone")}</span>
                <select
                  value={defaultTimezone}
                  onChange={(e) => setDefaultTimezone(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">{t("orgSettings.noDefault")}</option>
                  {allTimezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-muted">{t("orgSettings.defaultLanguage")}</span>
                <select
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">{t("orgSettings.noDefault")}</option>
                  {supportedLanguages.map((lang) => (
                    <option key={lang} value={lang}>
                      {languageLabels[lang]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <Button type="submit" disabled={isSaving} className="mt-6">
            {t("common.save")}
          </Button>
        </form>
      ) : (
        <div className="mt-6 max-w-lg rounded-xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-fg">{t("orgSettings.general")}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted">{t("common.name")}</dt>
              <dd className="text-fg">{organization.name}</dd>
            </div>
            <div>
              <dt className="text-muted">{t("orgSettings.taxId")}</dt>
              <dd className="text-fg">{organization.taxId === "" ? "—" : organization.taxId}</dd>
            </div>
          </dl>
        </div>
      )}

      {canDelete && (
        <div className="mt-6 max-w-lg rounded-xl border border-danger/30 bg-danger/5 p-5 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-danger">
            <AlertTriangle className="h-4 w-4" strokeWidth={2} />
            {t("orgSettings.dangerZone")}
          </h2>
          <p className="mt-2 text-sm text-muted">{t("orgSettings.deleteWarning")}</p>
          <Button
            type="button"
            variant="danger"
            onClick={() => setConfirmingDelete(true)}
            disabled={isDeleting}
            className="mt-3"
          >
            {t("orgSettings.deleteOrganization")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title={t("orgSettings.confirmDeleteTitle", { name: organization.name })}
        description={t("orgSettings.confirmDeleteDescription")}
        confirmLabel={t("orgSettings.deleteOrganization")}
        cancelLabel={t("common.cancel")}
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}
