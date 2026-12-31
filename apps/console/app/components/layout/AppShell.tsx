import {
  ArrowLeft,
  Building2,
  Check,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Shield,
  ShieldAlert,
  Tag,
  Ticket,
  User,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { logout } from "../../core/auth/auth";
import { switchOrganization } from "../../core/organizations/active-org";
import { OrganizationStatusSuspended } from "../../core/organizations/organizations-api";
import { meQuery, myOrgPermissionsQuery, organizationsQuery } from "../../core/organizations/queries";
import { projectQuery } from "../../core/projects/queries";
import { LanguageSwitcher } from "../ui/LanguageSwitcher";
import { NodoraMark } from "../ui/NodoraMark";
import { ThemeToggle } from "../ui/ThemeToggle";
import { TimezoneSwitcher } from "../ui/TimezoneSwitcher";

// canAccessSettings: the settings screen has nothing on it a viewer
// without 'organization.update' or 'organization.delete' could do
// (org-settings.tsx falls back to a read-only summary with no save
// button for everyone else) — so rather than link to a page that's
// empty for most members, the nav item itself only shows up for
// whoever actually has something to do there.
function navItems(orgId: string, t: (key: string) => string, canAccessSettings: boolean) {
  const items = [
    { to: `/orgs/${orgId}`, label: t("nav.dashboard"), icon: LayoutDashboard, end: true },
    { to: `/orgs/${orgId}/tickets`, label: t("nav.tickets"), icon: Ticket, end: false },
    { to: `/orgs/${orgId}/checklists`, label: t("nav.checklists"), icon: ClipboardList, end: false },
    { to: `/orgs/${orgId}/members`, label: t("nav.members"), icon: Users, end: false },
    { to: `/orgs/${orgId}/billing`, label: t("nav.billing"), icon: CreditCard, end: false },
  ];
  if (canAccessSettings) {
    items.push({ to: `/orgs/${orgId}/settings`, label: t("nav.settings"), icon: Settings, end: false });
  }
  return items;
}

function projectNavItems(orgId: string, projectId: string, t: (key: string) => string) {
  return [
    { to: `/orgs/${orgId}/projects/${projectId}`, label: t("projectDetail.overview"), end: true },
    { to: `/orgs/${orgId}/projects/${projectId}/observations`, label: t("projectDetail.observations"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/checkreports`, label: t("projectDetail.checkReports"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/minutes`, label: t("projectDetail.minutes"), end: false },
    { to: `/orgs/${orgId}/projects/${projectId}/documents`, label: t("projectDetail.documents"), end: false },
  ];
}

function initialsOf(name: string, email: string): string {
  const source = name.trim() !== "" ? name : email;
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AppShell({ orgId, children }: { orgId: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: organizations } = useQuery(organizationsQuery());
  const { data: me } = useQuery(meQuery());
  const { data: myPermissions } = useQuery(myOrgPermissionsQuery(orgId));
  const canAccessSettings = Boolean(
    myPermissions?.includes("organization.update") || myPermissions?.includes("organization.delete"),
  );
  const [isSwitching, setIsSwitching] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isOrgMenuOpen, setIsOrgMenuOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // `useParams` reads the full matched route tree for the current URL,
  // not just this component's own route — so this picks up `projectId`
  // whenever a descendant like project-layout.tsx matched it, letting
  // the sidebar show fast access to a project's own sections without
  // project-layout.tsx (an inner route) needing to reach up into this
  // outer layout's shell.
  const { projectId } = useParams<{ projectId?: string }>();
  const { data: currentProject } = useQuery({
    ...projectQuery(projectId ?? "__none__"),
    enabled: projectId !== undefined,
  });

  const currentOrg = organizations?.find((org) => org.id === orgId);

  async function handleSwitch(nextOrgId: string) {
    setIsOrgMenuOpen(false);
    if (nextOrgId === orgId) return;
    setIsSwitching(true);
    try {
      await switchOrganization(nextOrgId);
      void navigate(`/orgs/${nextOrgId}`);
    } finally {
      setIsSwitching(false);
    }
  }

  async function handleLogout() {
    await logout();
    void navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-bg">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col overflow-y-auto border-r border-border bg-surface transition-transform duration-200 lg:static lg:translate-x-0 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-2 px-5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-white">
              <NodoraMark className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-fg">Nodora</span>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label={t("common.closeMenu")}
            className="rounded-md p-1 text-muted hover:bg-bg hover:text-fg lg:hidden"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <div className="relative px-3">
          <button
            type="button"
            onClick={() => setIsOrgMenuOpen((open) => !open)}
            disabled={isSwitching}
            aria-haspopup="menu"
            aria-expanded={isOrgMenuOpen}
            className="flex w-full items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-left text-sm font-medium text-fg hover:bg-bg disabled:opacity-50"
          >
            <Building2 className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
            <span className="min-w-0 flex-1 truncate">{currentOrg?.name ?? ""}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
          </button>

          {isOrgMenuOpen && (
            <div
              role="menu"
              className="absolute left-3 right-3 top-full z-10 mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-sm"
            >
              <ul className="max-h-60 overflow-y-auto py-1">
                {(organizations ?? []).map((org) => (
                  <li key={org.id}>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSwitch(org.id)}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-fg hover:bg-bg"
                    >
                      <span className="w-4 shrink-0">
                        {org.id === orgId && <Check className="h-4 w-4 text-primary" strokeWidth={2} />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{org.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <Link
                to="/organizations"
                onClick={() => setIsOrgMenuOpen(false)}
                className="flex items-center gap-2 border-t border-border px-3 py-2 text-sm font-medium text-primary hover:bg-bg"
              >
                <Plus className="h-4 w-4 shrink-0" strokeWidth={2} />
                {t("nav.allOrganizations")}
              </Link>
            </div>
          )}
        </div>

        {projectId !== undefined && currentProject !== undefined && (
          <div className="mt-4 px-3">
            <Link
              to={`/orgs/${orgId}`}
              className="flex items-center gap-1 px-2.5 text-xs text-muted hover:text-fg"
            >
              <ArrowLeft className="h-3 w-3" strokeWidth={2} />
              {t("nav.dashboard")}
            </Link>
            <p className="mt-1.5 flex items-center gap-1.5 truncate px-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <FolderKanban className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              {currentProject.name}
            </p>
            <div className="mt-1 space-y-0.5">
              {projectNavItems(orgId, projectId, t).map(({ to, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setIsSidebarOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                      isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                    }`
                  }
                >
                  {label}
                </NavLink>
              ))}
            </div>
          </div>
        )}

        <nav className="mt-4 flex-1 space-y-0.5 px-3">
          {navItems(orgId, t, canAccessSettings).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                  isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                }`
              }
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>

        {me?.isPlatformAdmin === true && (
          <div className="border-t border-border px-3 py-2">
            <p className="flex items-center gap-1.5 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
              <Shield className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              {t("nav.platformAdmin")}
            </p>
            <div className="mt-1 space-y-0.5">
              <NavLink
                to={`/orgs/${orgId}/project-categories`}
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                  }`
                }
              >
                <Tag className="h-4 w-4" strokeWidth={2} />
                {t("nav.projectCategories")}
              </NavLink>
              <NavLink
                to={`/orgs/${orgId}/admin-tickets`}
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                  }`
                }
              >
                <Inbox className="h-4 w-4" strokeWidth={2} />
                {t("nav.supportInbox")}
              </NavLink>
              <NavLink
                to={`/orgs/${orgId}/platform-admins`}
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                  }`
                }
              >
                <Shield className="h-4 w-4" strokeWidth={2} />
                {t("nav.platformAdmins")}
              </NavLink>
              <NavLink
                to={`/orgs/${orgId}/platform-organizations`}
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? "bg-primary/10 text-primary" : "text-muted hover:bg-bg hover:text-fg"
                  }`
                }
              >
                <Building2 className="h-4 w-4" strokeWidth={2} />
                {t("nav.organizationDirectory")}
              </NavLink>
            </div>
          </div>
        )}

        <div className="border-t border-border px-3 py-2">
          <TimezoneSwitcher className="w-full" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>

        <div className="relative border-t border-border p-3">
          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-bg"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {me?.avatarUrl ? (
                <img src={me.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initialsOf(me?.displayName ?? "", me?.email ?? "")
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-fg">
                {me?.displayName || me?.email || "…"}
              </span>
            </span>
          </button>

          {isMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-md border border-border bg-surface shadow-sm">
              <Link
                to={`/orgs/${orgId}/account`}
                onClick={() => setIsMenuOpen(false)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-fg hover:bg-bg"
              >
                <User className="h-4 w-4" strokeWidth={2} />
                {t("nav.myAccount")}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-sm text-fg hover:bg-bg"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
                {t("common.signOut")}
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            aria-label={t("common.openMenu")}
            className="rounded-md p-1.5 text-muted hover:bg-bg hover:text-fg"
          >
            <Menu className="h-5 w-5" strokeWidth={2} />
          </button>
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-white">
            <NodoraMark className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-fg">Nodora</span>
        </header>

        {currentOrg?.status === OrganizationStatusSuspended && (
          <div className="flex items-start gap-2 border-b border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
            <span>
              {t("orgLayout.orgSuspendedBanner")}
              {currentOrg.suspendedReason !== "" && `: ${currentOrg.suspendedReason}`}
            </span>
          </div>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
