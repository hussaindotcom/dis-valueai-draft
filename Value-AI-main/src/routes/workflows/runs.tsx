import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, CircleDashed, Clock3, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { RunVisualization } from "@/features/workflow/RunVisualization";
import {
  platformApi,
  platformApiUrl,
  type PlatformApproval,
  type PlatformRun,
} from "@/lib/platform-api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/workflows/runs")({
  head: () => ({
    meta: [
      { title: "Workflow runs — Orchestra" },
      {
        name: "description",
        content: "Visual workflow execution, tool activity, and persisted evidence.",
      },
    ],
  }),
  component: RunsPage,
});

function tone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "succeeded" || status === "approved") return "success";
  if (status === "failed" || status === "rejected") return "danger";
  if (status === "running") return "info";
  if (status.includes("approval")) return "warning";
  return "neutral";
}

function elapsed(run: PlatformRun): string {
  if (!run.started_at) return "not started";
  const end = run.finished_at ? new Date(run.finished_at).getTime() : Date.now();
  const seconds = Math.max(0, Math.floor((end - new Date(run.started_at).getTime()) / 1000));
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function runName(run: PlatformRun) {
  return String(
    run.inputs["service_name"] ??
      run.inputs["database_name"] ??
      run.inputs["stack_name"] ??
      run.workflow_definition?.summary ??
      "Platform workflow",
  );
}

function executionModeLabel(mode: PlatformRun["execution_mode"]) {
  return mode === "hybrid" ? "integrated" : "platform-managed";
}

function actorLabel(actor: string) {
  return actor.startsWith("demo.") ? actor.replace("demo.", "platform.") : actor;
}

function RunsPage() {
  const [runs, setRuns] = useState<PlatformRun[]>([]);
  const [approvals, setApprovals] = useState<PlatformApproval[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRuns = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const [nextRuns, nextApprovals] = await Promise.all([
        platformApi.listRuns(),
        platformApi.listApprovals(),
      ]);
      setRuns(nextRuns);
      setApprovals(nextApprovals);
      setSelectedRunId((current) =>
        current && nextRuns.some((run) => run.id === current) ? current : (nextRuns[0]?.id ?? null),
      );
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

  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedRunId) ?? runs[0],
    [runs, selectedRunId],
  );
  const completed =
    selectedRun?.node_runs.filter((node) => node.status === "succeeded").length ?? 0;
  const total = selectedRun?.node_runs.length ?? 0;
  const currentNode = selectedRun?.node_runs.find(
    (node) =>
      node.status === "running" || node.status.includes("approval") || node.output["polling"],
  );

  return (
    <AppShell title="Workflow runs" breadcrumb={["orchestrate", "runs"]}>
      <SectionTitle
        title="Visual run history"
        description="Follow workflow state; select any node for MCP calls, parameters, outputs, and evidence"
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

      {runs.length ? (
        <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-2 xl:max-h-[680px] xl:overflow-y-auto xl:pr-1">
            {runs.map((run) => {
              const isSelected = run.id === selectedRun?.id;
              const succeeded = run.node_runs.filter((node) => node.status === "succeeded").length;
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => setSelectedRunId(run.id)}
                  className={cn(
                    "panel w-full p-3 text-left transition hover:border-primary/30",
                    isSelected && "border-primary/40 bg-white/70 ring-2 ring-primary/10",
                  )}
                >
                  <div className="flex items-center gap-2">
                    {run.status === "succeeded" ? (
                      <CheckCircle2 className="size-4 text-success" />
                    ) : run.status === "running" ? (
                      <CircleDashed className="size-4 animate-spin text-info" />
                    ) : (
                      <Clock3 className="size-4 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                      {runName(run)}
                    </span>
                    <Pill variant={tone(run.status)}>{run.status.replaceAll("_", " ")}</Pill>
                  </div>
                  <div className="mono mt-2 flex justify-between text-[9px] text-muted-foreground">
                    <span>{run.id.slice(0, 8)}</span>
                    <span>
                      {succeeded}/{run.node_runs.length} steps
                    </span>
                  </div>
                </button>
              );
            })}
          </aside>

          {selectedRun ? (
            <main className="min-w-0">
              <div className="panel mb-3 p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">{runName(selectedRun)}</h2>
                      <Pill variant="info">{executionModeLabel(selectedRun.execution_mode)}</Pill>
                      <Pill variant={tone(selectedRun.status)}>
                        {selectedRun.status.replaceAll("_", " ")}
                      </Pill>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {selectedRun.workflow_definition?.summary ||
                        "Persisted platform workflow execution"}
                    </p>
                  </div>
                  <div className="mono text-right text-[10px] text-muted-foreground">
                    <p>{new Date(selectedRun.created_at).toLocaleString()}</p>
                    <p className="mt-1">elapsed {elapsed(selectedRun)}</p>
                  </div>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <div className="rounded-xl border border-border bg-white/50 p-3">
                    <p className="text-[9px] uppercase text-muted-foreground">Progress</p>
                    <p className="mono mt-1 text-xs">
                      {completed} / {total} complete
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-white/50 p-3">
                    <p className="text-[9px] uppercase text-muted-foreground">Current step</p>
                    <p className="mono mt-1 truncate text-xs">
                      {currentNode?.label ?? selectedRun.status}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-white/50 p-3">
                    <p className="text-[9px] uppercase text-muted-foreground">Started by</p>
                    <p className="mono mt-1 truncate text-xs">
                      {actorLabel(selectedRun.created_by)}
                    </p>
                  </div>
                </div>
              </div>
              <RunVisualization run={selectedRun} approvals={approvals} />
            </main>
          ) : null}
        </div>
      ) : null}
    </AppShell>
  );
}
