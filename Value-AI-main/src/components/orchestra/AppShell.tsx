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
import { OrchestraLogo } from "./OrchestraLogo";
import { UserProfileMenu } from "./UserProfileMenu";

const nav: {
  section: string;
  items: { label: string; to: string; icon: typeof Rocket; badge?: string }[];
}[] = [
  {
    section: "Operate",
    items: [
      { label: "Dashboard", to: "/", icon: LayoutDashboard },
      { label: "Applications", to: "/applications", icon: Rocket },
      { label: "Observability", to: "/observability", icon: Activity },
    ],
  },
  {
    section: "Orchestrate",
    items: [
      { label: "Workflow canvas", to: "/workflows", icon: CircuitBoard },
      { label: "My Workflows", to: "/workflows/my-workflows", icon: FolderKanban },
      { label: "Golden paths", to: "/workflows/templates", icon: Workflow },
      { label: "Runs", to: "/workflows/runs", icon: ScrollText },
      { label: "Approvals", to: "/approvals", icon: ShieldCheck },
    ],
  },
  {
    section: "Govern",
    items: [
      { label: "Catalog", to: "/catalog", icon: Library },
      { label: "Git & releases", to: "/git", icon: GitBranch },
      { label: "Security & policy", to: "/security", icon: Boxes },
      { label: "Audit log", to: "/audit", icon: ScrollText },
      { label: "Integration Hub", to: "/integrations", icon: Plug },
      { label: "Settings", to: "/settings", icon: Settings },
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
          sidebarCollapsed ? "w-[12.25rem]" : "w-64",
        )}
      >
        <aside
          className={cn(
            "sidebar-glass absolute left-0 top-0 flex overflow-hidden transition-[width,height] duration-500 ease-[cubic-bezier(.45,0,.55,1)]",
            sidebarCollapsed
              ? "sidebar-glass--collapsed h-[5.5rem] w-[12.25rem]"
              : "h-screen w-64",
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-[5.5rem] shrink-0 items-center justify-between gap-2 px-5">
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
                className="grid size-8 shrink-0 place-items-center border border-border bg-card text-sidebar-foreground hover:border-black"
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
                <ScrollArea className="min-h-0 flex-1 py-5">
                  <div ref={navContainerRef} className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-0 bg-sidebar-accent transition-[transform,width,height,opacity] duration-500 ease-[cubic-bezier(.45,0,.55,1)] before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-highlight before:content-['']"
                      style={{
                        width: navPill.width,
                        height: navPill.height,
                        transform: `translate(${navPill.left}px, ${navPill.top}px)`,
                        opacity: navPill.visible ? 1 : 0,
                      }}
                    />
                    {nav.map((group) => (
                      <div key={group.section} className="relative z-10 mb-6">
                        <p className="px-5 pb-2 eyebrow text-[10px] text-muted-foreground">
                          {group.section}
                        </p>
                        <nav>
                          {group.items.map((item) => (
                            <Link
                              key={item.to}
                              to={item.to}
                              data-sidebar-active={isActive(item.to)}
                              className={cn(
                                "flex items-center gap-3 px-5 py-2.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/70 transition-colors duration-300 ease-out hover:text-sidebar-foreground",
                                isActive(item.to) && "text-sidebar-foreground",
                              )}
                            >
                              <item.icon className="size-4 shrink-0" strokeWidth={1.5} />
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
                <div className="shrink-0 border-t border-sidebar-border px-5 py-4">
                  <p className="eyebrow text-[9.5px] text-muted-foreground">Prepared for</p>
                  <p className="mt-1.5 text-[15px] font-semibold uppercase tracking-[0.32em] text-black">
                    Tapestry
                  </p>
                  <span className="shuttle mt-2.5 block" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {customHeader ? (
          customHeader()
        ) : (
          <header className="app-topbar-glass sticky top-0 z-[110] flex flex-wrap items-center gap-4 border-b px-4 py-4 md:px-8">
            <div className="min-w-0 flex-1">
              {breadcrumb?.length ? (
                <div className="mb-1 flex items-center gap-2 eyebrow text-[10px] text-muted-foreground">
                  <span className="shuttle w-6" aria-hidden="true" />
                  {breadcrumb.map((crumb, i) => (
                    <span key={crumb} className="flex items-center gap-1">
                      {i > 0 ? <ChevronRight className="size-3" /> : null}
                      {crumb}
                    </span>
                  ))}
                </div>
              ) : null}
              <h1 className="truncate text-2xl leading-tight md:text-[1.75rem]">{title}</h1>
            </div>
            <div className="topbar-search relative hidden w-64 xl:block">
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

        <div className="flex items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 py-2 text-sidebar-foreground lg:hidden">
          <Link
            to="/"
            aria-label="Orchestra home"
            className="grid size-8 shrink-0 place-items-center border border-border bg-card"
          >
            <OrchestraLogo markOnly className="size-6" />
          </Link>
          <span className="h-6 w-px shrink-0 bg-sidebar-border" aria-hidden="true" />
          <ScrollArea className="w-full">
            <div className="flex gap-2 pb-1">
              {nav
                .flatMap((g) => g.items)
                .map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/70",
                      isActive(item.to) && "border-highlight text-sidebar-foreground",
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
            "min-w-0 flex-1 p-4 transition-[margin,width] duration-500 ease-[cubic-bezier(.45,0,.55,1)] md:p-8",
            sidebarCollapsed && "lg:-ml-[12.25rem] lg:w-[calc(100%+12.25rem)]",
            mainClassName,
          )}
        >
          {children}
        </main>

        {!hideFooter ? (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-raised px-4 py-4 eyebrow text-[10px] text-muted-foreground md:px-8">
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
