import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  CircleAlert,
  Cpu,
  DollarSign,
  GitCommitHorizontal,
  Layers,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { HealthPill, Metric, SectionTitle, StatusPill } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { hasPermission, isViewerOnly } from "@/auth/authorization";
import {
  getAuthenticatedUserDisplayName,
  useAuthenticatedUser,
} from "@/hooks/use-authenticated-user";
import {
  alerts,
  applications,
  costByService,
  currentUser,
  metricSeries,
} from "@/lib/orchestra-data";
import { platformApi, type PlatformRun } from "@/lib/platform-api";

const RUNS_PER_PAGE = 5;

function paginationPages(currentPage: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  if (currentPage <= 4) return [1, 2, 3, 4, 5, "ellipsis-right", totalPages];
  if (currentPage >= totalPages - 3) {
    return [
      1,
      "ellipsis-left",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [
    1,
    "ellipsis-left",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis-right",
    totalPages,
  ];
}

function workflowLabel(run: PlatformRun): string {
  return (
    run.workflow_definition?.golden_path ??
    run.workflow_definition?.source_golden_path ??
    run.workflow_definition?.summary ??
    "-"
  );
}

function applicationLabel(run: PlatformRun): string {
  const application =
    run.inputs["service_name"] ?? run.inputs["database_name"] ?? run.inputs["stack_name"];
  const environment = run.inputs["environment"] ?? run.inputs["env"];

  if (application == null) return "-";
  return environment == null
    ? String(application)
    : `${String(application)} · ${String(environment)}`;
}

function triggerLabel(run: PlatformRun): string {
  return run.workflow_definition?.nodes.find((node) => node.kind === "trigger")?.label ?? "-";
}

function runDuration(run: PlatformRun): string {
  if (!run.started_at) return "-";

  const startedAt = new Date(run.started_at).getTime();
  const finishedAt = run.finished_at ? new Date(run.finished_at).getTime() : Date.now();
  if (!Number.isFinite(startedAt) || !Number.isFinite(finishedAt)) return "-";

  const seconds = Math.max(0, Math.floor((finishedAt - startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Orchestra Dashboard — Intent to Governed Infrastructure" },
      {
        name: "description",
        content:
          "Live view of applications, environments, resources, workflow runs, policy posture and cloud spend across your AWS estate.",
      },
      { property: "og:title", content: "Orchestra Dashboard" },
      {
        property: "og:description",
        content:
          "Applications, environments, workflow runs and policy posture in one control plane.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: authenticatedUser, isLoading: userLoading } = useAuthenticatedUser();
  const canCreateApplication =
    hasPermission(authenticatedUser, "application:create") && !isViewerOnly(authenticatedUser);
  const canOpenWorkflowCanvas =
    hasPermission(authenticatedUser, "workflow:canvas:view") && !isViewerOnly(authenticatedUser);
  const authenticatedUserName = userLoading
    ? "…"
    : getAuthenticatedUserDisplayName(authenticatedUser);
  const [runs, setRuns] = useState<PlatformRun[]>([]);
  const [runsLoading, setRunsLoading] = useState(true);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [runsPage, setRunsPage] = useState(1);
  const envCount = applications.reduce((n, a) => n + a.environments.length, 0);
  const resourceCount = applications.reduce(
    (n, a) => n + a.environments.reduce((m, e) => m + e.resources, 0),
    0,
  );
  const spend = applications.reduce((n, a) => n + a.monthlyCost, 0);
  const sortedRuns = useMemo(
    () =>
      [...runs].sort(
        (left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
      ),
    [runs],
  );
  const runsPageCount = Math.max(1, Math.ceil(sortedRuns.length / RUNS_PER_PAGE));
  const paginatedRuns = useMemo(
    () => sortedRuns.slice((runsPage - 1) * RUNS_PER_PAGE, runsPage * RUNS_PER_PAGE),
    [runsPage, sortedRuns],
  );
  const runsPaginationPages = useMemo(
    () => paginationPages(runsPage, runsPageCount),
    [runsPage, runsPageCount],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadRuns() {
      try {
        const nextRuns = await platformApi.listRuns();
        if (cancelled) return;
        setRuns(nextRuns);
        setRunsError(null);
      } catch (error) {
        if (cancelled) return;
        setRunsError(error instanceof Error ? error.message : "Unable to load workflow runs.");
      } finally {
        if (!cancelled) setRunsLoading(false);
      }
    }

    void loadRuns();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setRunsPage((currentPage) => Math.min(currentPage, runsPageCount));
  }, [runsPageCount]);

  return (
    <AppShell
      title="Control plane overview"
      breadcrumb={["valuemomentum", "dashboard"]}
      actions={
        canCreateApplication ? (
          <Button asChild size="sm" variant="outline">
            <Link to="/applications">New application</Link>
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        <section className="px-1 pb-1 pt-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Hi {authenticatedUserName}, Welcome to the {currentUser.role} experience.
          </h1>
          <h2 className="mt-2 text-base font-medium text-muted-foreground md:text-lg">
            Get started with a governed golden path or build your own executable workflow.
          </h2>
        </section>
        <section className="panel gradient-signal relative overflow-hidden p-6">
          <div className="signal-grid absolute inset-0 opacity-30" />
          <div className="relative">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold md:text-3xl">Orchestra</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Every change entering AWS passes through the same governed pipeline: AI-proposed
                architecture, policy evaluation, cost estimation, human approval, and a versioned
                Git release.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {canOpenWorkflowCanvas ? (
                  <Button asChild size="sm">
                    <Link to="/workflows">Open workflow canvas</Link>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Applications"
            value={String(applications.length)}
            hint={`${envCount} environments`}
          />
          <Metric
            label="Managed resources"
            value={String(resourceCount)}
            hint="3 drifted"
            trend="down"
          />
          <Metric
            label="Monthly spend"
            value={`$${(spend / 1000).toFixed(1)}k`}
            hint="+4.1% vs last month"
          />
          <Metric label="Runs today" value="27" hint="24 succeeded · 1 failed" trend="up" />
        </section>

        <section className="grid gap-4 xl:grid-cols-3">
          <div className="panel p-4 xl:col-span-2">
            <SectionTitle
              title="Platform signals"
              description="p99 latency and error rate across production workloads"
            />
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metricSeries}>
                  <defs>
                    <linearGradient id="lat" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="t"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latency"
                    stroke="var(--chart-1)"
                    fill="url(#lat)"
                    strokeWidth={2}
                    name="p99 ms"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="panel p-4">
            <SectionTitle title="Spend by service" description="Current month, all accounts" />
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costByService}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted-foreground)"
                    fontSize={10}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" fill="var(--chart-2)" radius={[4, 4, 0, 0]} name="USD" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className="grid gap-4 xl:grid-cols-3">
          <div className="panel p-4 xl:col-span-2">
            <SectionTitle
              title="Applications"
              description="Health, version and environment rollout"
              action={
                <Button asChild size="sm" variant="ghost" className="gap-1">
                  <Link to="/applications">
                    View all <ArrowUpRight className="size-3.5" />
                  </Link>
                </Button>
              }
            />
            <div className="space-y-2">
              {applications.map((app) => (
                <Link
                  key={app.id}
                  to="/applications/$appId"
                  params={{ appId: app.id }}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-background/40 p-3 transition-colors hover:border-primary/40"
                >
                  <div className="grid size-9 place-items-center rounded-md bg-surface-raised text-primary">
                    <Cpu className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="mono truncate text-sm font-medium">{app.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {app.project} · {app.runtime} · {app.owner}
                    </p>
                  </div>
                  <div className="hidden w-40 sm:block">
                    <Progress
                      value={(app.policyPass / app.policyTotal) * 100}
                      className="h-1.5 bg-muted"
                    />
                    <p className="mono mt-1 text-[10px] text-muted-foreground">
                      policy {app.policyPass}/{app.policyTotal}
                    </p>
                  </div>
                  <span className="mono text-xs text-muted-foreground">{app.version}</span>
                  <HealthPill health={app.health} />
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel p-4">
              <SectionTitle title="Active alerts" />
              <ul className="space-y-2">
                {alerts.map((a) => (
                  <li
                    key={a.title}
                    className="flex gap-2.5 rounded-md border border-border bg-background/40 p-2.5"
                  >
                    <CircleAlert
                      className={
                        a.severity === "critical"
                          ? "mt-0.5 size-4 shrink-0 text-destructive"
                          : a.severity === "warning"
                            ? "mt-0.5 size-4 shrink-0 text-warning"
                            : "mt-0.5 size-4 shrink-0 text-info"
                      }
                    />
                    <div className="min-w-0">
                      <p className="text-xs leading-snug">{a.title}</p>
                      <p className="mono text-[10px] text-muted-foreground">
                        {a.app} · {a.when}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="panel p-4">
              <SectionTitle title="Governance" />
              <div className="space-y-2.5 text-xs">
                {[
                  { icon: ShieldCheck, label: "OPA policies enforced", value: "42" },
                  { icon: Layers, label: "Terraform modules pinned", value: "6" },
                  { icon: GitCommitHorizontal, label: "Releases this week", value: "11" },
                  { icon: DollarSign, label: "Budget guardrail", value: "78% used" },
                  { icon: Activity, label: "Reconciles passed", value: "119/122" },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-2">
                    <row.icon className="size-3.5 text-primary" />
                    <span className="flex-1 text-muted-foreground">{row.label}</span>
                    <span className="mono">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="panel p-4">
          <SectionTitle
            title="Recent workflow runs"
            description="Durable DAG executions with approval gates"
            action={
              <Button asChild size="sm" variant="ghost" className="gap-1">
                <Link to="/workflows/runs">
                  Run history <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="mono border-b border-border text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="pb-2 font-medium">Run</th>
                  <th className="pb-2 font-medium">Workflow</th>
                  <th className="pb-2 font-medium">Application</th>
                  <th className="pb-2 font-medium">Trigger</th>
                  <th className="pb-2 font-medium">Duration</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {runsLoading ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-xs text-muted-foreground">
                      Loading workflow runs…
                    </td>
                  </tr>
                ) : null}
                {!runsLoading && runsError ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-xs text-destructive">
                      {runsError}
                    </td>
                  </tr>
                ) : null}
                {!runsLoading && !runsError && !sortedRuns.length ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center text-xs text-muted-foreground">
                      No workflow runs yet.
                    </td>
                  </tr>
                ) : null}
                {!runsLoading && !runsError
                  ? paginatedRuns.map((run) => (
                      <tr key={run.id} className="border-b border-border/60 last:border-0">
                        <td className="mono py-2.5 text-xs" title={run.id}>
                          <Link
                            to="/workflows/runs"
                            search={{ runId: run.id }}
                            className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label={`Open workflow run ${run.id}`}
                          >
                            {run.id.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="py-2.5">{workflowLabel(run)}</td>
                        <td className="mono py-2.5 text-xs text-muted-foreground">
                          {applicationLabel(run)}
                        </td>
                        <td className="mono py-2.5 text-xs text-muted-foreground">
                          {triggerLabel(run)}
                        </td>
                        <td className="mono py-2.5 text-xs">{runDuration(run)}</td>
                        <td className="py-2.5">
                          <StatusPill
                            status={
                              run.status === "succeeded" ||
                              run.status === "running" ||
                              run.status === "failed" ||
                              run.status === "awaiting_approval"
                                ? run.status
                                : "queued"
                            }
                          />
                        </td>
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>
          {!runsLoading && !runsError && sortedRuns.length ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
              <p className="mono text-[10px] text-muted-foreground">
                Showing {(runsPage - 1) * RUNS_PER_PAGE + 1}–
                {Math.min(runsPage * RUNS_PER_PAGE, sortedRuns.length)} of {sortedRuns.length} runs
              </p>
              <nav aria-label="Workflow runs pagination" className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={runsPage === 1}
                  onClick={() => setRunsPage((page) => Math.max(1, page - 1))}
                >
                  Previous
                </Button>
                {runsPaginationPages.map((page) =>
                  typeof page === "number" ? (
                    <Button
                      key={page}
                      type="button"
                      size="icon"
                      variant={runsPage === page ? "default" : "ghost"}
                      className="size-8"
                      aria-label={`Go to page ${page}`}
                      aria-current={runsPage === page ? "page" : undefined}
                      onClick={() => setRunsPage(page)}
                    >
                      {page}
                    </Button>
                  ) : (
                    <span
                      key={page}
                      aria-hidden="true"
                      className="grid size-8 place-items-center text-xs text-muted-foreground"
                    >
                      …
                    </span>
                  ),
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={runsPage === runsPageCount}
                  onClick={() => setRunsPage((page) => Math.min(runsPageCount, page + 1))}
                >
                  Next
                </Button>
              </nav>
            </div>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
