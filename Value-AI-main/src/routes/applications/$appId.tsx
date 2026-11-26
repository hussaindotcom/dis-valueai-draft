import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CircleCheck,
  CircleDot,
  Database,
  GitBranch,
  Globe,
  Lock,
  Server,
  TriangleAlert,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/orchestra/AppShell";
import {
  HealthPill,
  MetaList,
  Metric,
  Pill,
  SectionTitle,
} from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Environment } from "@/lib/orchestra-data";
import {
  auditEvents,
  findApplication,
  metricSeries,
  policyResults,
  pullRequests,
  releases,
  resources,
  terraformModules,
  workflowRuns,
} from "@/lib/orchestra-data";
import { platformApi, type SoftwareComponent } from "@/lib/platform-api";

export const Route = createFileRoute("/applications/$appId")({
  loader: ({ params }) => {
    const app = findApplication(params.appId);
    return { app };
  },
  head: ({ params }) => ({
    meta: [
      { title: `${params.appId} application detail — Orchestra` },
      {
        name: "description",
        content: `Environments, resources, Terraform state, Git releases, policy results, observability and cost for ${params.appId}.`,
      },
      { property: "og:title", content: `${params.appId} — Orchestra` },
      {
        property: "og:description",
        content: `Governed infrastructure detail for ${params.appId}: environments, drift, releases and policy.`,
      },
    ],
  }),
  component: ApplicationDetail,
});

const tabs = [
  "overview",
  "architecture",
  "environments",
  "resources",
  "workflows",
  "git",
  "terraform",
  "security",
  "observability",
  "cost",
  "activity",
] as const;

function ApplicationDetail() {
  const { app } = Route.useLoaderData();
  const { appId } = Route.useParams();
  if (!app) return <OnboardedComponentDetail componentId={appId} />;
  const appRuns = workflowRuns.filter((r) => r.app === app.name);

  return (
    <AppShell
      title={app.name}
      breadcrumb={["valuemomentum", app.project, app.name]}
      actions={
        <>
          <Button asChild size="sm" variant="ghost" className="gap-1.5">
            <Link to="/applications">
              <ArrowLeft className="size-4" /> All apps
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/workflows">Run workflow</Link>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <section className="panel flex flex-wrap items-center gap-4 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <HealthPill health={app.health} />
              <Pill>{app.runtime}</Pill>
              <Pill>{app.version}</Pill>
              <Pill variant={app.drift ? "warning" : "success"}>{app.drift} drift</Pill>
            </div>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{app.description}</p>
            <p className="mono mt-2 text-[11px] text-primary">{app.repo}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 mono text-xs sm:grid-cols-4">
            <Stat k="owner" v={app.owner} />
            <Stat k="envs" v={String(app.environments.length)} />
            <Stat k="spend" v={`$${app.monthlyCost.toLocaleString()}`} />
            <Stat k="policy" v={`${app.policyPass}/${app.policyTotal}`} />
          </div>
        </section>

        <Tabs defaultValue="overview">
          <ScrollArea className="w-full">
            <TabsList className="mono flex w-max gap-1 bg-surface p-1 text-[11px]">
              {tabs.map((t) => (
                <TabsTrigger key={t} value={t} className="capitalize">
                  {t}
                </TabsTrigger>
              ))}
            </TabsList>
          </ScrollArea>

          <TabsContent value="overview" className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Latest deploy" value="2h ago" hint={`${app.version} on main`} />
              <Metric label="p99 latency" value="168 ms" hint="-6% vs 24h" trend="up" />
              <Metric label="Error rate" value="0.24%" hint="within SLO" trend="up" />
              <Metric
                label="Monthly cost"
                value={`$${app.monthlyCost.toLocaleString()}`}
                hint="+2.4%"
              />
            </div>
            <div className="grid gap-4 xl:grid-cols-3">
              <div className="panel p-4 xl:col-span-2">
                <SectionTitle title="Traffic and latency" description="Last 24 hours" />
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metricSeries}>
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
                        dataKey="requests"
                        stroke="var(--chart-2)"
                        fill="var(--chart-2)"
                        fillOpacity={0.15}
                        name="requests"
                      />
                      <Area
                        type="monotone"
                        dataKey="latency"
                        stroke="var(--chart-1)"
                        fill="var(--chart-1)"
                        fillOpacity={0.15}
                        name="p99 ms"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="panel p-4">
                <SectionTitle title="Latest release" />
                <div className="space-y-2 mono text-[11px]">
                  {[
                    ["version", app.version],
                    ["commit", "a1b2c3d4e5f6"],
                    ["branch", "main"],
                    ["terraform sha", "f6e5d4c3b2a1"],
                    ["workflow run", "wf-run-4821"],
                    ["status", "deployed"],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex justify-between gap-2 border-b border-border/60 pb-1.5"
                    >
                      <span className="text-muted-foreground">{k}</span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <Button size="sm" variant="outline" className="mt-3 w-full">
                  Roll back one version
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="architecture" className="mt-4">
            <div className="panel p-4">
              <SectionTitle
                title="Resource graph"
                description="Generated from desired state, clickable in canvas"
              />
              <div className="signal-grid rounded-lg border border-border p-6">
                <div className="grid gap-4 lg:grid-cols-3">
                  {[
                    {
                      title: "Network",
                      icon: Globe,
                      items: ["aws.vpc (3 AZ)", "aws.alb (internal)", "security groups: 6"],
                    },
                    {
                      title: "Compute",
                      icon: Server,
                      items: ["aws.eks 1.31", "nodegroup 6x m7g.large", "IRSA roles: 4"],
                    },
                    {
                      title: "Data",
                      icon: Database,
                      items: ["aws.rds postgres 16", "aws.elasticache redis", "aws.s3 artifacts"],
                    },
                  ].map((col) => (
                    <div key={col.title} className="space-y-2">
                      <p className="mono flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-primary">
                        <col.icon className="size-3.5" /> {col.title}
                      </p>
                      {col.items.map((i) => (
                        <div
                          key={i}
                          className="mono rounded-md border border-border bg-surface px-3 py-2 text-[11px]"
                        >
                          {i}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2 mono text-[11px] text-muted-foreground">
                  <Pill variant="success">
                    <Lock className="size-3" /> KMS encryption everywhere
                  </Pill>
                  <Pill variant="info">flow logs + OTel traces</Pill>
                  <Pill variant="neutral">state: s3://vm-tfstate/payments-api</Pill>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="environments" className="mt-4">
            <div className="grid gap-3 lg:grid-cols-3">
              {app.environments.map((env: Environment) => (
                <div key={env.id} className="panel p-4">
                  <div className="flex items-center justify-between">
                    <p className="mono text-sm uppercase tracking-wider">{env.type}</p>
                    <HealthPill health={env.health} />
                  </div>
                  <div className="mt-3 space-y-1.5 mono text-[11px] text-muted-foreground">
                    <Row k="region" v={env.region} />
                    <Row k="account" v={env.account} />
                    <Row k="resources" v={String(env.resources)} />
                    <Row k="cost" v={`$${env.cost.toLocaleString()}/mo`} />
                    <Row k="last deploy" v={env.lastDeploy} />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1">
                      Plan
                    </Button>
                    <Button size="sm" className="flex-1">
                      Deploy
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="resources" className="mt-4">
            <div className="panel overflow-x-auto p-4">
              <SectionTitle
                title="Resources"
                description="Desired vs actual state with drift detection"
              />
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="mono border-b border-border text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="pb-2 font-medium">Name</th>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 font-medium">Class</th>
                    <th className="pb-2 font-medium">Desired</th>
                    <th className="pb-2 font-medium">Actual</th>
                    <th className="pb-2 font-medium">Cost</th>
                    <th className="pb-2 font-medium">State</th>
                  </tr>
                </thead>
                <tbody>
                  {resources.map((r) => (
                    <tr key={r.id} className="border-b border-border/60 last:border-0">
                      <td className="mono py-2.5 text-xs">{r.name}</td>
                      <td className="mono py-2.5 text-xs text-primary">{r.type}</td>
                      <td className="py-2.5 text-xs text-muted-foreground">{r.class}</td>
                      <td className="mono py-2.5 text-xs">{r.desired}</td>
                      <td
                        className={
                          r.drift ? "mono py-2.5 text-xs text-warning" : "mono py-2.5 text-xs"
                        }
                      >
                        {r.actual}
                      </td>
                      <td className="mono py-2.5 text-xs">${r.cost}</td>
                      <td className="py-2.5">
                        {r.drift ? (
                          <Pill variant="warning">
                            <TriangleAlert className="size-3" /> drift
                          </Pill>
                        ) : (
                          <Pill variant="success">
                            <CircleCheck className="size-3" /> in sync
                          </Pill>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="workflows" className="mt-4 space-y-3">
            {appRuns.length === 0 ? (
              <div className="panel p-6 text-sm text-muted-foreground">
                No runs recorded for this application yet.
              </div>
            ) : null}
            {appRuns.map((run) => (
              <div key={run.id} className="panel p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="mono text-sm">{run.workflow}</p>
                  <Pill>{run.id}</Pill>
                  <Pill variant="info">{run.trigger}</Pill>
                  <span className="mono ml-auto text-[11px] text-muted-foreground">
                    {run.started}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {run.steps.map((s) => (
                    <div
                      key={s.name}
                      className="mono flex items-center gap-1.5 rounded-md border border-border bg-background/50 px-2.5 py-1.5 text-[11px]"
                    >
                      <CircleDot
                        className={
                          s.status === "succeeded"
                            ? "size-3 text-success"
                            : s.status === "failed"
                              ? "size-3 text-destructive"
                              : s.status === "running"
                                ? "size-3 animate-pulse text-info"
                                : s.status === "awaiting_approval"
                                  ? "size-3 text-warning"
                                  : "size-3 text-muted-foreground"
                        }
                      />
                      {s.name}
                      <span className="text-muted-foreground">{s.duration}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="git" className="mt-4 grid gap-4 xl:grid-cols-2">
            <div className="panel p-4">
              <SectionTitle
                title="Releases"
                description="Semantic versions linked to commits and Terraform state"
              />
              <div className="space-y-2">
                {releases
                  .filter((r) => r.app === app.name)
                  .map((r) => (
                    <div
                      key={r.version}
                      className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-2.5 mono text-[11px]"
                    >
                      <span className="text-sm text-foreground">{r.version}</span>
                      <span className="text-muted-foreground">{r.commit}</span>
                      <Pill
                        variant={
                          r.status === "deployed"
                            ? "success"
                            : r.status === "rolled_back"
                              ? "danger"
                              : "neutral"
                        }
                      >
                        {r.status}
                      </Pill>
                      <span className="ml-auto text-muted-foreground">{r.when}</span>
                    </div>
                  ))}
              </div>
            </div>
            <div className="panel p-4">
              <SectionTitle title="Branches & pull requests" />
              <div className="space-y-2">
                {["main", "release/1.3", "feat/idempotency-keys"].map((b) => (
                  <div
                    key={b}
                    className="mono flex items-center gap-2 rounded-md border border-border bg-background/40 p-2.5 text-[11px]"
                  >
                    <GitBranch className="size-3.5 text-primary" />
                    {b}
                  </div>
                ))}
                {pullRequests
                  .filter((p) => p.repo === app.name)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="rounded-md border border-border bg-background/40 p-2.5"
                    >
                      <p className="text-xs">{p.title}</p>
                      <p className="mono mt-1 text-[10px] text-muted-foreground">
                        <MetaList items={[`#${p.id}`, p.author, p.state, `checks ${p.checks}`]} />
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="terraform" className="mt-4 grid gap-4 xl:grid-cols-2">
            <div className="panel p-4">
              <SectionTitle
                title="Module versions"
                description="Pinned by Git tag for reproducibility"
              />
              <div className="space-y-2">
                {terraformModules.map((m) => (
                  <div
                    key={m.name}
                    className="mono flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-2.5 text-[11px]"
                  >
                    <span className="text-foreground">{m.name}</span>
                    <span className="text-primary">{m.version}</span>
                    <Pill variant={m.verified ? "success" : "warning"}>
                      {m.verified ? "verified" : "unverified"}
                    </Pill>
                    <span className="ml-auto text-muted-foreground">{m.usedBy} apps</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel p-4">
              <SectionTitle title="Latest plan" description="terraform plan for wf-run-4821" />
              <pre className="mono max-h-72 overflow-auto rounded-md border border-border bg-background/70 p-3 text-[11px] leading-relaxed text-muted-foreground">
                {`Terraform will perform the following actions:

  ~ module.rds.aws_db_instance.this
      instance_class: "db.r6g.medium" -> "db.r6g.large"

  ~ module.eks.aws_eks_node_group.app
      desired_size: 4 -> 6

  + module.observability.aws_cloudwatch_metric_alarm.p99
      threshold: 250
      period: 60

Plan: 1 to add, 2 to change, 0 to destroy.
Estimated monthly cost change: +$180.00`}
              </pre>
            </div>
          </TabsContent>

          <TabsContent value="security" className="mt-4">
            <div className="panel p-4">
              <SectionTitle
                title="Policy results"
                description="OPA and Checkov evaluated on every plan"
              />
              <div className="space-y-2">
                {policyResults.map((p) => (
                  <div
                    key={p.name}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-2.5"
                  >
                    <span className="mono text-xs">{p.name}</span>
                    <Pill>{p.engine}</Pill>
                    <Pill
                      variant={
                        p.severity === "critical" || p.severity === "high" ? "danger" : "neutral"
                      }
                    >
                      {p.severity}
                    </Pill>
                    <span className="mono ml-auto text-[11px] text-muted-foreground">
                      {p.target}
                    </span>
                    <Pill
                      variant={
                        p.status === "pass" ? "success" : p.status === "warn" ? "warning" : "danger"
                      }
                    >
                      {p.status}
                    </Pill>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="observability" className="mt-4 grid gap-4 xl:grid-cols-3">
            <div className="panel p-4 xl:col-span-2">
              <SectionTitle title="Error rate" description="CloudWatch + OTel" />
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={metricSeries}>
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
                      dataKey="errors"
                      stroke="var(--chart-4)"
                      fill="var(--chart-4)"
                      fillOpacity={0.2}
                      name="% errors"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="panel p-4">
              <SectionTitle title="Logs" />
              <pre className="mono max-h-52 overflow-auto rounded-md border border-border bg-background/70 p-3 text-[10px] leading-relaxed text-muted-foreground">
                {`14:30:02 INFO  charge accepted id=ch_88f1
14:30:02 INFO  ledger.write ok 12ms
14:30:03 WARN  redis latency 41ms
14:30:04 INFO  charge accepted id=ch_88f2
14:30:07 ERROR upstream timeout retry=1
14:30:08 INFO  retry succeeded 220ms`}
              </pre>
            </div>
          </TabsContent>

          <TabsContent value="cost" className="mt-4">
            <div className="panel p-4">
              <SectionTitle title="Cost breakdown" description="Per resource, current month" />
              <div className="space-y-2">
                {resources.map((r) => (
                  <div key={r.id} className="flex items-center gap-3">
                    <span className="mono w-48 shrink-0 truncate text-xs">{r.name}</span>
                    <Progress
                      value={Math.min(100, (r.cost / 1200) * 100)}
                      className="h-2 bg-muted"
                    />
                    <span className="mono w-16 shrink-0 text-right text-xs">${r.cost}</span>
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="activity" className="mt-4">
            <div className="panel p-4">
              <SectionTitle title="Activity" description="Audit trail of every actor and action" />
              <ol className="relative space-y-3 border-l border-border pl-4">
                {auditEvents.map((e, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
                    <p className="mono text-xs">
                      <MetaList
                        items={[
                          <span key="action" className="text-primary">
                            {e.action}
                          </span>,
                          e.resource,
                        ]}
                      />
                    </p>
                    <p className="mono text-[10px] text-muted-foreground">
                      <MetaList items={[e.actor, e.when, e.meta]} />
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}

function OnboardedComponentDetail({ componentId }: { componentId: string }) {
  const [component, setComponent] = useState<SoftwareComponent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    platformApi
      .getComponent(componentId)
      .then((record) => {
        if (active) setComponent(record);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load the software component.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [componentId]);

  if (error) {
    return (
      <AppShell title="Application unavailable" breadcrumb={["valuemomentum", "applications"]}>
        <div className="panel border-destructive/40 p-6 text-sm text-destructive">{error}</div>
      </AppShell>
    );
  }

  if (!component) {
    return (
      <AppShell title="Loading application" breadcrumb={["valuemomentum", "applications"]}>
        <div className="panel p-6 text-sm text-muted-foreground">
          Loading the persisted software component…
        </div>
      </AppShell>
    );
  }

  const scmEvidence =
    typeof component.evidence["evidence"] === "string"
      ? component.evidence["evidence"]
      : "No textual SCM evidence was returned.";
  const scmMetadata = component.evidence["metadata"] ?? {};

  return (
    <AppShell
      title={component.name}
      breadcrumb={["valuemomentum", "applications", component.name]}
      actions={
        <>
          <Button asChild size="sm" variant="ghost" className="gap-1.5">
            <Link to="/applications">
              <ArrowLeft className="size-4" /> All apps
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to="/workflows/runs">View source run</Link>
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <section className="panel flex flex-wrap items-start gap-4 p-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Pill variant="success">{component.status}</Pill>
              <Pill>{component.runtime}</Pill>
              <Pill>{component.lifecycle}</Pill>
              <Pill variant="info">{component.scm_provider}</Pill>
            </div>
            <a
              href={component.repository_url}
              target="_blank"
              rel="noreferrer"
              className="mono mt-3 block truncate text-xs text-primary hover:underline"
            >
              {component.repository_url}
            </a>
          </div>
          <div className="grid grid-cols-2 gap-3 mono text-xs sm:grid-cols-4">
            <Stat k="owner" v={component.owner} />
            <Stat k="workspace" v={component.repository_workspace} />
            <Stat k="repository" v={component.repository_slug} />
            <Stat k="provider" v={component.scm_provider} />
          </div>
        </section>

        <div className="grid gap-4 xl:grid-cols-3">
          <section className="panel p-4 xl:col-span-2">
            <SectionTitle
              title="SCM onboarding evidence"
              description="Evidence returned by the standalone SCM agent and persisted by Orchestra"
            />
            <pre className="mono max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-background/70 p-3 text-[11px] leading-relaxed text-muted-foreground">
              {scmEvidence}
            </pre>
          </section>

          <section className="panel p-4">
            <SectionTitle title="Catalog record" />
            <div className="space-y-2 mono text-[11px] text-muted-foreground">
              <Row k="component id" v={component.id} />
              <Row k="source run" v={component.last_onboarding_run_id} />
              <Row k="created" v={new Date(component.created_at).toLocaleString()} />
              <Row k="updated" v={new Date(component.updated_at).toLocaleString()} />
            </div>
          </section>
        </div>

        <section className="panel p-4">
          <SectionTitle
            title="SCM metadata"
            description="Structured metadata preserved from the agent response"
          />
          <pre className="mono max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-background/70 p-3 text-[11px] leading-relaxed text-muted-foreground">
            {JSON.stringify(scmMetadata, null, 2)}
          </pre>
        </section>
      </div>
    </AppShell>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md border border-border bg-background/60 p-2.5">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{k}</p>
      <p className="mt-0.5 truncate text-xs text-foreground">{v}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2 border-b border-border/60 pb-1.5">
      <span>{k}</span>
      <span className="text-foreground">{v}</span>
    </div>
  );
}
