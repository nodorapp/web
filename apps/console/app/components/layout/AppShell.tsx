import {
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Settings,
  Ticket,
  Users,
} from "lucide-react";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { logout } from "../../core/auth/auth";
import { switchOrganization } from "../../core/organizations/active-org";
import { meQuery, organizationsQuery } from "../../core/organizations/queries";

function navItems(orgId: string) {
  return [
    { to: `/orgs/${orgId}`, label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: `/orgs/${orgId}/tickets`, label: "Tickets", icon: Ticket, end: false },
    { to: `/orgs/${orgId}/checklists`, label: "Checklists", icon: ClipboardList, end: false },
    { to: `/orgs/${orgId}/members`, label: "Members", icon: Users, end: false },
    { to: `/orgs/${orgId}/billing`, label: "Billing", icon: CreditCard, end: false },
    { to: `/orgs/${orgId}/settings`, label: "Settings", icon: Settings, end: false },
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
  const { data: organizations } = useQuery(organizationsQuery());
  const { data: me } = useQuery(meQuery());
  const [isSwitching, setIsSwitching] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const currentOrg = organizations?.find((org) => org.id === orgId);

  async function handleSwitch(nextOrgId: string) {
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
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface">
        <div className="flex h-16 items-center gap-2 px-5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-sm font-bold text-white">
            N
          </div>
          <span className="text-base font-semibold tracking-tight text-fg">Nodora</span>
        </div>

        <div className="px-3">
          {organizations !== undefined && organizations.length > 1 ? (
            <select
              value={orgId}
              disabled={isSwitching}
              onChange={(e) => void handleSwitch(e.target.value)}
              className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="truncate rounded-md px-2.5 py-1.5 text-sm font-medium text-muted">
              {currentOrg?.name ?? ""}
            </p>
          )}
        </div>

        <nav className="mt-4 flex-1 space-y-0.5 px-3">
          {navItems(orgId).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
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
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-fg hover:bg-bg"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
