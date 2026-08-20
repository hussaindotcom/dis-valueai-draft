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

import { AppShell } from "@/components/orchestra/AppShell";
import {
  HealthPill,
  Metric,
  SectionTitle,
  StatusPill,
  Pill,
} from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  alerts,
  applications,
  costByService,
  currentUser,
  metricSeries,
  workflowRuns,
} from "@/lib/orchestra-data";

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
  const envCount = applications.reduce((n, a) => n + a.environments.length, 0);
  const resourceCount = applications.reduce(
    (n, a) => n + a.environments.reduce((m, e) => m + e.resources, 0),
    0,
  );
  const spend = applications.reduce((n, a) => n + a.monthlyCost, 0);

  return (
    <AppShell
      title="Control plane overview"
      breadcrumb={["valuemomentum", "dashboard"]}
      actions={
        <Button asChild size="sm" variant="outline">
          <Link to="/applications">New application</Link>
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="px-1 pb-1 pt-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Hi {currentUser.name}, Welcome to the {currentUser.role} experience.
          </h1>
          <h2 className="mt-2 text-base font-medium text-muted-foreground md:text-lg">
            Get started with a governed golden path or build your own executable workflow.
          </h2>
        </section>
        <section className="panel gradient-signal relative overflow-hidden p-6">
          <div className="signal-grid absolute inset-0 opacity-30" />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <Pill variant="info">core loop</Pill>
              <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
                Intent → Architecture → Workflow → Policy → Terraform → AWS
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Every change entering AWS passes through the same governed pipeline: AI-proposed
                architecture, policy evaluation, cost estimation, human approval, and a versioned
                Git release.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link to="/workflows">Open workflow canvas</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/approvals">Review 3 approvals</Link>
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mono text-xs">
              {[
                { k: "reconcile loop", v: "every 6h" },
                { k: "drift open", v: "3 resources" },
                { k: "policy pass rate", v: "96.4%" },
                { k: "mean apply time", v: "4m 12s" },
              ].map((s) => (
                <div key={s.k} className="rounded-md border border-border bg-background/60 p-3">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    {s.k}
                  </p>
                  <p className="mt-1 text-sm text-foreground">{s.v}</p>
                </div>
              ))}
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
                {workflowRuns.map((run) => (
                  <tr key={run.id} className="border-b border-border/60 last:border-0">
                    <td className="mono py-2.5 text-xs text-primary">{run.id}</td>
                    <td className="py-2.5">{run.workflow}</td>
                    <td className="mono py-2.5 text-xs text-muted-foreground">
                      {run.app} · {run.env}
                    </td>
                    <td className="mono py-2.5 text-xs text-muted-foreground">{run.trigger}</td>
                    <td className="mono py-2.5 text-xs">{run.duration}</td>
                    <td className="py-2.5">
                      <StatusPill status={run.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
