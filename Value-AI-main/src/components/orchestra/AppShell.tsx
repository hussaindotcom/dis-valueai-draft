import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  Boxes,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircuitBoard,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Library,
  Plug,
  Rocket,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Workflow,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { organization } from "@/lib/orchestra-data";
import { hasAnyPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import { OrchestraLogo } from "./OrchestraLogo";
import { UserProfileMenu } from "./UserProfileMenu";

const nav: {
  section: string;
  items: {
    label: string;
    to: string;
    icon: typeof Rocket;
    permissions: string[];
    badge?: string;
  }[];
}[] = [
  {
    section: "Operate",
    items: [
      { label: "Dashboard", to: "/", icon: LayoutDashboard, permissions: ["dashboard:view"] },
      {
        label: "Applications",
        to: "/applications",
        icon: Rocket,
        permissions: ["application:view"],
      },
      {
        label: "Observability",
        to: "/observability",
        icon: Activity,
        permissions: ["observability:view"],
      },
    ],
  },
  {
    section: "Orchestrate",
    items: [
      {
        label: "My Workflows",
        to: "/workflows/my-workflows",
        icon: FolderKanban,
        permissions: ["workflow:saved:view"],
      },
      {
        label: "Workflow canvas",
        to: "/workflows",
        icon: CircuitBoard,
        permissions: ["workflow:canvas:view"],
      },
      {
        label: "Golden paths",
        to: "/workflows/templates",
        icon: Workflow,
        permissions: ["golden_path:view"],
      },
      {
        label: "Runs",
        to: "/workflows/runs",
        icon: ScrollText,
        permissions: ["runs:view", "golden_path_runs:view"],
      },
      {
        label: "Approvals",
        to: "/approvals",
        icon: ShieldCheck,
        permissions: ["approvals:view", "workflow:publish:request:view"],
      },
    ],
  },
  {
    section: "Govern",
    items: [
      { label: "Catalog", to: "/catalog", icon: Library, permissions: ["catalog:view"] },
      { label: "Git & releases", to: "/git", icon: GitBranch, permissions: ["git:view"] },
      { label: "Security & policy", to: "/security", icon: Boxes, permissions: ["security:view"] },
      { label: "Audit log", to: "/audit", icon: ScrollText, permissions: ["audit:view"] },
      {
        label: "Integration Hub",
        to: "/integrations",
        icon: Plug,
        permissions: ["integration:view"],
      },
      { label: "Settings", to: "/settings", icon: Settings, permissions: ["guardrails:view"] },
    ],
  },
];

type NavPillPosition = {
  top: number;
  left: number;
  width: number;
  height: number;
  visible: boolean;
};

function pagePermissions(pathname: string): string[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return ["dashboard:view"];
  if (path === "/applications" || path.startsWith("/applications/")) {
    return ["application:view"];
  }
  if (path === "/observability") return ["observability:view"];
  if (path === "/workflows") return ["workflow:canvas:view"];
  if (path.startsWith("/workflows/custom/")) {
    return ["workflow:canvas:view", "workflow:published:view"];
  }
  if (path === "/workflows/my-workflows") return ["workflow:saved:view"];
  if (path === "/workflows/templates" || path.startsWith("/workflows/golden-paths/")) {
    return ["golden_path:view"];
  }
  if (path === "/workflows/runs") return ["runs:view", "golden_path_runs:view"];
  if (path === "/approvals") return ["approvals:view", "workflow:publish:request:view"];
  if (path === "/catalog") return ["catalog:view"];
  if (path === "/git") return ["git:view"];
  if (path === "/security") return ["security:view"];
  if (path === "/audit") return ["audit:view"];
  if (path === "/integrations") return ["integration:view"];
  if (path === "/settings") return ["guardrails:view"];
  return ["__admin_only__"];
}

let retainedNavPill: NavPillPosition = {
  top: 0,
  left: 0,
  width: 0,
  height: 0,
  visible: false,
};

export function AppShell({
  title,
  breadcrumb,
  actions,
  customHeader,
  mainClassName,
  hideFooter = false,
  children,
}: {
  title: string;
  breadcrumb?: string[];
  actions?: ReactNode;
  customHeader?: () => ReactNode;
  mainClassName?: string;
  hideFooter?: boolean;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: user, isLoading: userLoading, isError: userError } = useAuthenticatedUser();
  const visibleNav = nav
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => hasAnyPermission(user, ...item.permissions))
        .map((item) =>
          item.to === "/workflows/my-workflows" && user?.roles?.includes("admin")
            ? { ...item, label: "Workflows" }
            : item,
        ),
    }))
    .filter((group) => group.items.length > 0);
  const requiredPagePermissions = pagePermissions(pathname);
  const pageAllowed =
    requiredPagePermissions.length === 0 || hasAnyPermission(user, ...requiredPagePermissions);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navContainerRef = useRef<HTMLDivElement>(null);
  const [navPill, setNavPill] = useState<NavPillPosition>(() => ({ ...retainedNavPill }));
  const isActive = (to: string) => {
    if (to === "/") return pathname === "/";
    if (to === "/workflows/templates" && pathname.startsWith("/workflows/golden-paths/"))
      return true;
    if (to === "/workflows/my-workflows" && pathname.startsWith("/workflows/custom/")) return true;
    return pathname === to;
  };

  useEffect(() => {
    let measureFrame = 0;
    const startFrame = requestAnimationFrame(() => {
      measureFrame = requestAnimationFrame(() => {
        const container = navContainerRef.current;
        const active = container?.querySelector<HTMLElement>('[data-sidebar-active="true"]');
        if (!container || !active) {
          setNavPill((current) => ({ ...current, visible: false }));
          return;
        }
        const containerRect = container.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();
        const nextPosition = {
          top: activeRect.top - containerRect.top,
          left: activeRect.left - containerRect.left,
          width: activeRect.width,
          height: activeRect.height,
          visible: true,
        };
        retainedNavPill = nextPosition;
        setNavPill(nextPosition);
      });
    });
    return () => {
      cancelAnimationFrame(startFrame);
      cancelAnimationFrame(measureFrame);
    };
  }, [pathname, sidebarCollapsed]);

  return (
    <div className="app-shell flex min-h-screen w-full bg-background">
      <div
        className={cn(
          "sticky top-0 z-[100] hidden h-screen shrink-0 transition-[width] duration-500 ease-[cubic-bezier(.22,1,.36,1)] lg:block",
          sidebarCollapsed ? "w-[12.25rem]" : "w-[15.75rem]",
        )}
      >
        <aside
          className={cn(
            "sidebar-glass absolute left-3 top-3 flex overflow-hidden rounded-3xl border border-sidebar-border transition-[width,height,box-shadow,backdrop-filter,background] duration-500 ease-[cubic-bezier(.22,1,.36,1)]",
            sidebarCollapsed
              ? "sidebar-glass--collapsed h-[5.5rem] w-[11.5rem]"
              : "h-[calc(100vh-1.5rem)] w-60",
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-[5.4rem] shrink-0 items-center justify-between gap-2 px-3.5">
              <OrchestraLogo
                animated
                className={cn(
                  "max-w-[10.5rem] transition-[width,height] duration-500",
                  sidebarCollapsed ? "h-12 w-28" : "h-14 w-[10.5rem]",
                )}
              />
              <button
                type="button"
                onClick={() => setSidebarCollapsed((value) => !value)}
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="grid size-8 shrink-0 place-items-center rounded-xl border border-slate-900/15 bg-white/20 text-sidebar-foreground shadow-[inset_0_1px_0_rgba(255,255,255,.45)] hover:!bg-white/20"
              >
                {sidebarCollapsed ? (
                  <ChevronUp className="size-4" />
                ) : (
                  <ChevronDown className="size-4" />
                )}
              </button>
            </div>
            <div
              className={cn(
                "grid min-h-0 transition-[grid-template-rows,opacity,transform] duration-500 ease-[cubic-bezier(.22,1,.36,1)]",
                sidebarCollapsed
                  ? "translate-y-12 grid-rows-[0fr] opacity-0"
                  : "flex-1 translate-y-0 grid-rows-[1fr] opacity-100",
              )}
            >
              <div className="flex min-h-0 flex-col overflow-hidden">
                <Separator className="bg-sidebar-border" />
                <ScrollArea className="min-h-0 flex-1 px-2 py-3">
                  <div ref={navContainerRef} className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-0 rounded-full border border-white/65 bg-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,.82),inset_0_-1px_0_rgba(53,82,108,.12),0_7px_18px_rgba(45,72,96,.12)] backdrop-blur-xl backdrop-saturate-150 transition-[transform,width,height,opacity] duration-500 ease-[cubic-bezier(.22,1,.36,1)]"
                      style={{
                        width: navPill.width,
                        height: navPill.height,
                        transform: `translate(${navPill.left}px, ${navPill.top}px)`,
                        opacity: navPill.visible ? 1 : 0,
                      }}
                    />
                    {visibleNav.map((group) => (
                      <div key={group.section} className="relative z-10 mb-4">
                        <p className="px-3 pb-1.5 mono text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-foreground/65">
                          {group.section}
                        </p>
                        <nav className="space-y-0.5">
                          {group.items.map((item) => (
                            <Link
                              key={item.to}
                              to={item.to}
                              data-sidebar-active={isActive(item.to)}
                              className={cn(
                                "flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-sm font-bold text-sidebar-foreground/90 transition-all duration-300 ease-out hover:bg-white/10 hover:text-sidebar-accent-foreground",
                                isActive(item.to) &&
                                  "scale-[1.015] text-[14.5px] text-sidebar-accent-foreground hover:bg-transparent [&>svg]:scale-110 [&>span]:scale-[1.025]",
                              )}
                            >
                              <item.icon className="size-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                              {item.badge ? (
                                <span className="ml-auto mono rounded-full bg-warning/15 px-1.5 text-[10px] font-semibold text-warning">
                                  {item.badge}
                                </span>
                              ) : null}
                            </Link>
                          ))}
                        </nav>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {customHeader ? (
          customHeader()
        ) : (
          <header className="app-topbar-glass sticky top-3 z-[110] mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 md:px-6">
            <div className="min-w-0 flex-1">
              {breadcrumb?.length ? (
                <div className="flex items-center gap-1 mono text-[11px] text-muted-foreground">
                  {breadcrumb.map((crumb, i) => (
                    <span key={crumb} className="flex items-center gap-1">
                      {i > 0 ? <ChevronRight className="size-3" /> : null}
                      {crumb}
                    </span>
                  ))}
                </div>
              ) : null}
              <h1 className="truncate text-lg font-semibold md:text-xl">{title}</h1>
            </div>
            <div className="topbar-search relative hidden w-64 rounded-xl xl:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search apps, resources, runs"
                className="topbar-search-field h-9 border-0 bg-transparent pl-8 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
            <div className="flex items-center gap-2">
              {actions}
              <UserProfileMenu />
            </div>
          </header>
        )}

        <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-sidebar-border bg-sidebar px-3 py-2 text-sidebar-foreground lg:hidden">
          <Link
            to="/"
            aria-label="Orchestra home"
            className="grid size-8 shrink-0 place-items-center rounded-xl border border-white/60 bg-white/35 shadow-sm"
          >
            <OrchestraLogo markOnly className="size-6" />
          </Link>
          <span className="h-6 w-px shrink-0 bg-sidebar-border" aria-hidden="true" />
          <ScrollArea className="w-full">
            <div className="flex gap-2 pb-1">
              {visibleNav
                .flatMap((g) => g.items)
                .map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-1.5 whitespace-nowrap rounded-full border border-sidebar-border px-3 py-1.5 text-xs font-bold text-sidebar-foreground/85",
                      isActive(item.to) && "border-primary/50 bg-primary/10 text-primary",
                    )}
                  >
                    <item.icon className="size-3.5" />
                    {item.label}
                  </Link>
                ))}
            </div>
          </ScrollArea>
        </div>

        <main
          className={cn(
            "min-w-0 flex-1 p-4 transition-[margin,width] duration-500 ease-[cubic-bezier(.22,1,.36,1)] md:p-6",
            sidebarCollapsed && "lg:-ml-[12.25rem] lg:w-[calc(100%+12.25rem)]",
            mainClassName,
          )}
        >
          {userLoading ? (
            <div className="panel p-5 text-sm text-muted-foreground">Loading permissions...</div>
          ) : userError ? (
            <div className="panel p-5 text-sm text-destructive">
              Unable to load your permissions. Refresh or contact an administrator.
            </div>
          ) : pageAllowed ? (
            children
          ) : (
            <div className="panel mx-auto max-w-xl p-6 text-center">
              <h2 className="font-semibold">Access denied</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Your role does not grant access to this page.
              </p>
            </div>
          )}
        </main>

        {!hideFooter ? (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 mono text-[11px] text-muted-foreground md:px-6">
            <span>
              {organization.name} · {organization.plan} · governed automation
            </span>
            <span>control-plane v0.1.0 · integrated execution</span>
          </footer>
        ) : null}
      </div>
    </div>
  );
}
