import { Link, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  Activity,
  Boxes,
  ChevronRight,
  CircuitBoard,
  GitBranch,
  Github,
  LayoutDashboard,
  Library,
  Rocket,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkle,
  Workflow,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { organization } from "@/lib/orchestra-data";
import { CopilotPanel } from "./CopilotPanel";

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
      { label: "Templates", to: "/workflows/templates", icon: Workflow },
      { label: "Runs", to: "/workflows/runs", icon: ScrollText },
      { label: "Approvals", to: "/approvals", icon: ShieldCheck, badge: "3" },
    ],
  },
  {
    section: "Govern",
    items: [
      { label: "Catalog", to: "/catalog", icon: Library },
      { label: "Git & releases", to: "/git", icon: GitBranch },
      { label: "Security & policy", to: "/security", icon: Boxes },
      { label: "Audit log", to: "/audit", icon: ScrollText },
      { label: "Settings", to: "/settings", icon: Settings },
    ],
  },
];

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
  customHeader?: (helpers: { openCopilot: () => void }) => ReactNode;
  mainClassName?: string;
  hideFooter?: boolean;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [copilotOpen, setCopilotOpen] = useState(false);

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname === to);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="sidebar-glass sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border lg:flex">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <div className="grid size-8 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <CircuitBoard className="size-4" />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-semibold text-sidebar-foreground">VALUE AI</p>
            <p className="mono text-[10px] uppercase tracking-widest text-sidebar-foreground/55">
              {organization.slug}
            </p>
          </div>
        </div>
        <Separator className="bg-sidebar-border" />
        <ScrollArea className="flex-1 px-2 py-3">
          {nav.map((group) => (
            <div key={group.section} className="mb-4">
              <p className="px-3 pb-1.5 mono text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/45">
                {group.section}
              </p>
              <nav className="space-y-0.5">
                {group.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md border border-transparent px-3 py-2 text-sm text-sidebar-foreground/68 transition-colors hover:bg-white/8 hover:text-sidebar-accent-foreground",
                      isActive(item.to) &&
                        "border-sidebar-primary/30 bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_0_0_var(--sidebar-primary)]",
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
        </ScrollArea>
        <div className="border-t border-sidebar-border p-3">
          <Button
            variant="outline"
            className="w-full justify-start gap-2 border-white/12 bg-white/6 text-sidebar-foreground shadow-none hover:bg-white/12 hover:text-white"
            onClick={() => setCopilotOpen(true)}
          >
            <Sparkle className="size-4 text-sidebar-primary" />
            Ask copilot
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {customHeader ? (
          customHeader({ openCopilot: () => setCopilotOpen(true) })
        ) : (
          <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-3 md:px-6">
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
            <div className="relative hidden w-64 xl:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search apps, resources, runs" className="h-9 pl-8 bg-surface" />
            </div>
            <div className="flex items-center gap-2">
              {actions}
              <Button size="sm" className="gap-1.5" onClick={() => setCopilotOpen(true)}>
                <Sparkle className="size-4" />
                Copilot
              </Button>
              <div className="grid size-8 place-items-center rounded-full bg-surface-raised mono text-xs font-semibold">
                AM
              </div>
            </div>
          </header>
        )}

        <div className="flex items-center gap-3 border-b border-border bg-sidebar px-4 py-2 lg:hidden">
          <ScrollArea className="w-full">
            <div className="flex gap-2 pb-1">
              {nav
                .flatMap((g) => g.items)
                .map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground",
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

        <main className={cn("min-w-0 flex-1 p-4 md:p-6", mainClassName)}>{children}</main>

        {!hideFooter ? (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 mono text-[11px] text-muted-foreground md:px-6">
            <span>
              {organization.name} · {organization.plan} · {organization.cloudAccounts} cloud
              accounts
            </span>
            <span className="flex items-center gap-1.5">
              <Github className="size-3.5" /> control-plane v0.9.0 · region{" "}
              {organization.regions[0]}
            </span>
          </footer>
        ) : null}
      </div>

      <CopilotPanel open={copilotOpen} onOpenChange={setCopilotOpen} />
    </div>
  );
}
