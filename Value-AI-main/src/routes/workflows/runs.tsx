import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { platformApi, platformApiUrl, type PlatformRun } from "@/lib/platform-api";

export const Route = createFileRoute("/workflows/runs")({
  head: () => ({
    meta: [
      { title: "Workflow runs — Value AI" },
      { name: "description", content: "Persistent backend workflow runs and per-step evidence." },
    ],
  }),
  component: RunsPage,
});

function tone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "succeeded" || status === "approved") return "success";
  if (status === "failed" || status === "rejected") return "danger";
  if (status === "running") return "info";
  if (status === "awaiting_approval" || status === "waiting_approval") return "warning";
  return "neutral";
}

function elapsed(run: PlatformRun): string {
  if (!run.started_at) return "not started";
  const end = run.finished_at ? new Date(run.finished_at).getTime() : Date.now();
  const seconds = Math.max(0, Math.floor((end - new Date(run.started_at).getTime()) / 1000));
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function StructuredEvidence({ output }: { output: Record<string, unknown> }) {
  const plan = record(output["plan"]);
  const delivery = record(output["delivery"]);
  const pipeline = record(output["pipeline"]);

  if (plan) {
    const awsPolicy = record(plan["policy"]);
    const awsPreflight = record(plan["preflight"]);
    const changes = Array.isArray(plan["changes"])
      ? plan["changes"].map(record).filter((change) => change !== null)
      : [];
    const isAwsTwoTierPlan = plan["architecture"] === "aws_two_tier";
    const isAwsDatabasePlan = Boolean(plan["stack_name"] && plan["engine"]);

    if (isAwsDatabasePlan) {
      return (
        <div className="mt-3 rounded-md border border-info/25 bg-info/5 p-3 text-[10px]">
          <div className="flex flex-wrap items-center gap-2">
            <Pill variant="info">{isAwsTwoTierPlan ? "AWS TWO-TIER" : "AWS RDS"}</Pill>
            <span className="mono">{String(plan["stack_name"])}</span>
            <span className="mono text-muted-foreground">
              {isAwsTwoTierPlan
                ? `${String(plan["ec2_instance_type"])} + ${String(plan["engine"])} ${String(plan["db_instance_class"])} · ${String(plan["region"])}`
                : `${String(plan["engine"])} · ${String(plan["instance_class"])} · ${String(plan["region"])}`}
            </span>
          </div>
          <p className="mono mt-2 break-all text-[9px] text-muted-foreground">
            plan {String(plan["plan_digest"] ?? "")}
          </p>
          <p className="mono mt-1 break-all text-[9px] text-muted-foreground">
            template {String(plan["template_sha256"] ?? "")}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            <Pill
              variant={
                awsPreflight?.["cloudformation_template_valid"] &&
                awsPreflight?.["rds_orderable"] &&
                (!isAwsTwoTierPlan ||
                  (awsPreflight?.["ec2_orderable"] && awsPreflight?.["ami_parameter_resolved"]))
                  ? "success"
                  : "danger"
              }
            >
              {awsPreflight?.["cloudformation_template_valid"] &&
              awsPreflight?.["rds_orderable"] &&
              (!isAwsTwoTierPlan ||
                (awsPreflight?.["ec2_orderable"] && awsPreflight?.["ami_parameter_resolved"]))
                ? "AWS preflight validated"
                : "AWS preflight missing"}
            </Pill>
            <Pill
              variant={
                isAwsTwoTierPlan
                  ? awsPolicy?.["free_tier_target"]
                    ? "success"
                    : "warning"
                  : awsPolicy?.["zero_spend_target"]
                    ? "success"
                    : "warning"
              }
            >
              {isAwsTwoTierPlan ? "free-tier target" : "zero-spend target"}
            </Pill>
            {isAwsTwoTierPlan ? (
              <Pill variant={awsPolicy?.["cost_acknowledged"] ? "warning" : "danger"}>
                public IPv4 cost acknowledged
              </Pill>
            ) : (
              <Pill variant={awsPolicy?.["single_az"] ? "success" : "warning"}>single AZ</Pill>
            )}
            <Pill
              variant={
                (
                  isAwsTwoTierPlan
                    ? awsPolicy?.["database_public_access"]
                    : awsPolicy?.["public_access"]
                )
                  ? "danger"
                  : "success"
              }
            >
              {isAwsTwoTierPlan ? "private DB" : "private"}
            </Pill>
            <Pill variant={awsPolicy?.["nat_gateway"] ? "danger" : "success"}>no NAT gateway</Pill>
            <Pill variant={awsPolicy?.["load_balancer"] ? "danger" : "success"}>
              no load balancer
            </Pill>
          </div>
          <div className="mt-2 space-y-1">
            {changes.map((change, index) => (
              <div
                key={`${String(change["resource"])}-${index}`}
                className="flex items-center justify-between rounded border border-border p-2"
              >
                <span className="uppercase text-primary">
                  {String(change["action"] ?? "change")}
                </span>
                <span className="mono">
                  {String(change["resource"] ?? "resource")}
                  {change["count"] ? ` × ${String(change["count"])}` : ""}
                </span>
              </div>
            ))}
          </div>
          {plan["template"] ? (
            <details className="mt-2 rounded border border-border p-2">
              <summary className="cursor-pointer text-primary">
                Review CloudFormation template
              </summary>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap bg-muted p-2 text-[9px] text-muted-foreground">
                {String(plan["template"])}
              </pre>
            </details>
          ) : null}
          {awsPolicy?.["warning"] ? (
            <p className="mt-2 text-warning">{String(awsPolicy["warning"])}</p>
          ) : null}
        </div>
      );
    }

    return (
      <div className="mt-3 rounded-md border border-info/25 bg-info/5 p-3 text-[10px]">
        <div className="flex flex-wrap items-center gap-2">
          <Pill variant="info">{String(plan["workload_type"] ?? "delivery plan")}</Pill>
          <span className="mono text-muted-foreground">{String(plan["image"] ?? "")}</span>
        </div>
        <p className="mono mt-2 break-all text-[9px] text-muted-foreground">
          plan {String(plan["plan_digest"] ?? "")}
        </p>
        <div className="mt-2 space-y-1">
          {changes.map((change) => (
            <details key={String(change["path"])} className="rounded border border-border p-2">
              <summary className="cursor-pointer">
                <span className="mr-2 uppercase text-primary">{String(change["operation"])}</span>
                <span className="mono">{String(change["path"])}</span>
              </summary>
              <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap bg-muted p-2 text-[9px] text-muted-foreground">
                {String(change["content"] ?? "")}
              </pre>
            </details>
          ))}
        </div>
      </div>
    );
  }

  if (delivery) {
    return (
      <div className="mt-3 rounded-md border border-success/25 bg-success/5 p-3 text-[10px]">
        <p>
          Pull request #{String(delivery["pull_request_id"] ?? "")} created on{" "}
          <span className="mono">{String(delivery["branch"] ?? "")}</span>
        </p>
        {delivery["pull_request_url"] ? (
          <a
            className="mt-2 inline-flex items-center gap-1 text-primary hover:underline"
            href={String(delivery["pull_request_url"])}
            target="_blank"
            rel="noreferrer"
          >
            Open pull request <ExternalLink className="size-3" />
          </a>
        ) : null}
      </div>
    );
  }

  if (pipeline) {
    return (
      <div className="mt-3 rounded-md border border-success/25 bg-success/5 p-3 text-[10px]">
        <div className="flex items-center gap-2">
          <Pill variant={pipeline["status"] === "successful" ? "success" : "danger"}>
            {String(pipeline["status"] ?? "unknown")}
          </Pill>
          <span>Bitbucket Pipeline #{String(pipeline["build_number"] ?? "")}</span>
        </div>
        {pipeline["pipeline_url"] ? (
          <a
            className="mt-2 inline-flex items-center gap-1 text-primary hover:underline"
            href={String(pipeline["pipeline_url"])}
            target="_blank"
            rel="noreferrer"
          >
            View pipeline <ExternalLink className="size-3" />
          </a>
        ) : null}
      </div>
    );
  }

  return null;
}

function RunsPage() {
  const [runs, setRuns] = useState<PlatformRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRuns = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setRuns(await platformApi.listRuns());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load runs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRuns(true);
    const timer = window.setInterval(() => void loadRuns(), 1000);
    return () => window.clearInterval(timer);
  }, [loadRuns]);

  return (
    <AppShell title="Workflow runs" breadcrumb={["orchestrate", "runs"]}>
      <SectionTitle
        title="Persistent run history"
        description="Live state from the platform backend; active runs refresh every second"
        action={
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => void loadRuns(true)}
          >
            <RefreshCw className="size-3.5" /> Refresh
          </Button>
        }
      />

      {error ? (
        <div className="panel mb-4 border-destructive/30 p-4 text-xs text-destructive">
          {error}{" "}
          <span className="mono ml-2 text-[10px] text-muted-foreground">{platformApiUrl}</span>
        </div>
      ) : null}
      {loading ? (
        <div className="panel p-5 text-sm text-muted-foreground">Loading runs…</div>
      ) : null}
      {!loading && !runs.length ? (
        <div className="panel p-5 text-sm text-muted-foreground">
          No backend runs yet. Start one from Golden paths.
        </div>
      ) : null}

      <div className="space-y-4">
        {runs.map((run) => (
          <article key={run.id} className="panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-xs text-primary">{run.id.slice(0, 8)}</span>
              <span className="text-sm font-medium">
                {String(
                  run.inputs["service_name"] ?? run.inputs["database_name"] ?? "Platform workflow",
                )}
              </span>
              <Pill variant="info">{run.execution_mode}</Pill>
              <Pill variant={tone(run.status)}>{run.status.replaceAll("_", " ")}</Pill>
              <span className="mono ml-auto text-[10px] text-muted-foreground">
                {new Date(run.created_at).toLocaleString()} · {elapsed(run)}
              </span>
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {run.node_runs.map((node) => (
                <div key={node.id} className="rounded-md border border-border bg-background/55 p-3">
                  <div className="flex items-center gap-2">
                    <span className="mono flex-1 truncate text-[11px]">{node.label}</span>
                    <Pill variant={tone(node.status)}>{node.status.replaceAll("_", " ")}</Pill>
                  </div>
                  <p className="mono mt-2 text-[9px] uppercase tracking-wider text-muted-foreground">
                    {node.executor} executor · attempt {node.attempt}
                  </p>
                  {node.error ? (
                    <p className="mt-2 text-[11px] text-destructive">{node.error}</p>
                  ) : null}
                  <StructuredEvidence output={node.output} />
                  {node.logs ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-[10px] text-primary">
                        View persisted log
                      </summary>
                      <pre className="mt-2 whitespace-pre-wrap rounded bg-muted p-2 text-[9px] text-muted-foreground">
                        {node.logs}
                      </pre>
                    </details>
                  ) : null}
                  {Object.keys(node.output).length ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-[10px] text-primary">
                        View persisted evidence
                      </summary>
                      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-[9px] text-muted-foreground">
                        {JSON.stringify(node.output, null, 2)}
                      </pre>
                    </details>
                  ) : null}
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </AppShell>
  );
}
