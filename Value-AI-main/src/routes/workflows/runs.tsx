import { createFileRoute } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  RefreshCw,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { MetaList, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RunVisualization } from "@/features/workflow/RunVisualization";
import {
  platformApi,
  platformApiUrl,
  type PlatformApproval,
  type PlatformRun,
  type PlatformRunSummary,
} from "@/lib/platform-api";
import { cn } from "@/lib/utils";

type RunsSearch = { runId?: string };
type RunFilter = "active" | "all" | "succeeded" | "failed";

export const Route = createFileRoute("/workflows/runs")({
  validateSearch: (search: Record<string, unknown>): RunsSearch =>
    typeof search["runId"] === "string" ? { runId: search["runId"] } : {},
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

function elapsed(run: PlatformRun | PlatformRunSummary): string {
  if (!run.started_at) return "not started";
  const end = run.finished_at ? new Date(run.finished_at).getTime() : Date.now();
  const seconds = Math.max(0, Math.floor((end - new Date(run.started_at).getTime()) / 1000));
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function runName(run: PlatformRun | PlatformRunSummary) {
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

function isActive(status: string) {
  return status === "queued" || status === "running" || status === "awaiting_approval";
}

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function runStatusLabel(status: string) {
  const labels: Record<string, string> = {
    succeeded: "Completed",
    failed: "Failed",
    running: "Running",
    queued: "Queued",
    awaiting_approval: "Needs approval",
    cancelled: "Stopped",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

function runStepSummary(run: PlatformRun | PlatformRunSummary) {
  const failed = run.node_runs.find((node) => node.status === "failed");
  if (failed) return `Stopped at ${failed.label}`;
  if (run.node_runs.length === 0) return "No steps started yet";
  if (run.node_runs.length === 1) return `Step: ${run.node_runs[0]!.label}`;
  return `${run.node_runs.length} steps: ${run.node_runs[0]!.label} to ${run.node_runs[run.node_runs.length - 1]!.label}`;
}

function RunsPage() {
  const { runId: linkedRunId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [runs, setRuns] = useState<PlatformRunSummary[]>([]);
  const [selectedRun, setSelectedRun] = useState<PlatformRun>();
  const [approvals, setApprovals] = useState<PlatformApproval[]>([]);
  const [runLimit, setRunLimit] = useState(50);
  const [hasOlderRuns, setHasOlderRuns] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(linkedRunId ?? null);
  const [filter, setFilter] = useState<RunFilter>(linkedRunId ? "all" : "active");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stopWarning, setStopWarning] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingRun, setDeletingRun] = useState(false);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);
  const [stoppingRun, setStoppingRun] = useState(false);

  const loadRuns = useCallback(
    async (showLoading = false) => {
      if (showLoading) setLoading(true);
      try {
        const page = await platformApi.listRuns(runLimit);
        const nextRuns = page.items;
        setRuns(nextRuns);
        setHasOlderRuns(page.pagination.nextOffset !== null);
        setSelectedRunId((current) => {
          if (linkedRunId) return linkedRunId;
          if (current) return current;
          return nextRuns.find((run) => isActive(run.status))?.id ?? nextRuns[0]?.id ?? null;
        });
        setError(null);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load runs.");
      } finally {
        setLoading(false);
      }
    },
    [linkedRunId, runLimit],
  );

  useEffect(() => {
    void loadRuns(true);
    const timer = window.setInterval(() => void loadRuns(), 10_000);
    return () => window.clearInterval(timer);
  }, [loadRuns]);

  useEffect(() => {
    if (!selectedRunId) {
      setSelectedRun(undefined);
      setApprovals([]);
      return undefined;
    }
    let active = true;
    const loadSelectedRun = async () => {
      try {
        const [detail, runApprovals] = await Promise.all([
          platformApi.getRun(selectedRunId),
          platformApi.listApprovals(undefined, selectedRunId),
        ]);
        if (!active) return;
        setSelectedRun(detail);
        setApprovals(runApprovals);
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load run details.");
        }
      }
    };
    void loadSelectedRun();
    const timer = window.setInterval(() => void loadSelectedRun(), 3_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedRunId]);
  const filteredRuns = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return runs.filter((run) => {
      const matchesFilter =
        filter === "all" || (filter === "active" && isActive(run.status)) || run.status === filter;
      const matchesQuery =
        !normalizedQuery ||
        [runName(run), run.id, run.status, run.created_by]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, runs]);
  const selectRun = useCallback(
    (runId: string) => {
      setStopWarning(null);
      setSelectedRun(undefined);
      setSelectedRunId(runId);
      void navigate({ search: { runId }, replace: true });
    },
    [navigate],
  );
  const changeFilter = (nextFilter: RunFilter) => {
    setFilter(nextFilter);
    const nextRun = runs.find((run) => {
      if (nextFilter === "all") return true;
      if (nextFilter === "active") return isActive(run.status);
      return run.status === nextFilter;
    });
    if (nextRun) selectRun(nextRun.id);
  };
  const activeCount = runs.filter((run) => isActive(run.status)).length;
  useEffect(() => {
    if (!loading && filter === "active" && activeCount === 0) setFilter("all");
  }, [activeCount, filter, loading]);
  const completed =
    selectedRun?.node_runs.filter((node) => node.status === "succeeded").length ?? 0;
  const total = selectedRun?.node_runs.length ?? 0;
  const currentNode = selectedRun?.node_runs.find(
    (node) =>
      node.status === "running" || node.status.includes("approval") || node.output["polling"],
  );

  const deleteSelectedRun = async () => {
    if (!selectedRun) return;
    setDeletingRun(true);
    try {
      await platformApi.deleteRun(selectedRun.id);
      const remaining = runs.filter((run) => run.id !== selectedRun.id);
      const nextRun = remaining[0] ?? null;
      setRuns(remaining);
      setApprovals((current) => current.filter((approval) => approval.run_id !== selectedRun.id));
      setSelectedRun(undefined);
      setSelectedRunId(nextRun?.id ?? null);
      setDeleteDialogOpen(false);
      await navigate({
        search: nextRun ? { runId: nextRun.id } : {},
        replace: true,
      });
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete run.");
    } finally {
      setDeletingRun(false);
    }
  };

  const stopSelectedRun = async () => {
    if (!selectedRun) return;
    setStoppingRun(true);
    try {
      const stopped = await platformApi.cancelRun(selectedRun.id);
      const warning = [...stopped.events]
        .reverse()
        .find((event) => event.event_type === "run.cancelled")?.payload["warning"];
      setStopWarning(typeof warning === "string" ? warning : null);
      setSelectedRun(stopped);
      setStopDialogOpen(false);
      setFilter("all");
      await loadRuns();
    } catch (stopError) {
      setError(stopError instanceof Error ? stopError.message : "Unable to stop run.");
    } finally {
      setStoppingRun(false);
    }
  };

  return (
    <AppShell title="Workflow runs" breadcrumb={["orchestrate", "runs"]}>
      <SectionTitle
        title="Visual run history"
        description="See what each run did, what it returned, and why a step failed."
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
      {stopWarning ? (
        <div className="panel mb-4 border-amber-400/40 p-4 text-xs text-amber-800">
          The run is stopped in Orchestra. {stopWarning} An external operation may still finish.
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
        <>
          <div className="panel mb-4 flex flex-wrap items-center gap-2 p-3">
            <div className="relative min-w-56 flex-1">
              <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a run by name, ID, status, or owner"
                className="h-9 bg-white/55 pl-9"
              />
            </div>
            {(["active", "all", "succeeded", "failed"] as RunFilter[]).map((item) => (
              <Button
                key={item}
                size="sm"
                variant={filter === item ? "default" : "outline"}
                onClick={() => changeFilter(item)}
              >
                {item === "active"
                  ? `Active (${activeCount})`
                  : item[0]!.toUpperCase() + item.slice(1)}
              </Button>
            ))}
          </div>
          <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="space-y-2 xl:max-h-[680px] xl:overflow-y-auto xl:pr-1">
              {!filteredRuns.length ? (
                <div className="panel p-4 text-xs text-muted-foreground">
                  No runs match this view. Choose All or clear the search.
                </div>
              ) : null}
              {filteredRuns.map((run) => {
                const isSelected = run.id === selectedRun?.id;
                const succeeded = run.node_runs.filter(
                  (node) => node.status === "succeeded",
                ).length;
                return (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => selectRun(run.id)}
                    aria-current={isSelected ? "true" : undefined}
                    className={cn(
                      "panel w-full p-3 text-left transition hover:border-primary/30",
                      isSelected && "border-primary/40 bg-white/70 ring-2 ring-primary/10",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {run.status === "succeeded" ? (
                        <CheckCircle2 className="size-4 shrink-0 text-success" />
                      ) : run.status === "running" ? (
                        <CircleDashed className="size-4 shrink-0 animate-spin text-info" />
                      ) : run.status === "failed" ? (
                        <AlertCircle className="size-4 shrink-0 text-destructive" />
                      ) : (
                        <Clock3 className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {runName(run)}
                      </span>
                      <Pill variant={tone(run.status)}>{runStatusLabel(run.status)}</Pill>
                    </div>
                    <p
                      className="mt-2 truncate text-xs text-foreground"
                      title={runStepSummary(run)}
                    >
                      {runStepSummary(run)}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span title={new Date(run.created_at).toLocaleString()}>
                        {new Date(run.created_at).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      <span>
                        {succeeded} of {run.node_runs.length} completed
                      </span>
                    </div>
                  </button>
                );
              })}
              {hasOlderRuns && runLimit < 200 ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setRunLimit((current) => Math.min(current + 50, 200))}
                >
                  Load 50 older runs
                </Button>
              ) : null}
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
                          {runStatusLabel(selectedRun.status)}
                        </Pill>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {runStepSummary(selectedRun)}
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="mono text-right text-[10px] text-muted-foreground">
                        <p>{new Date(selectedRun.created_at).toLocaleString()}</p>
                        <p className="mt-1">elapsed {elapsed(selectedRun)}</p>
                      </div>
                      {isActive(selectedRun.status) ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1.5 text-destructive hover:text-destructive"
                          onClick={() => setStopDialogOpen(true)}
                        >
                          <Square className="size-3" /> Stop run
                        </Button>
                      ) : null}
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive hover:text-destructive"
                        aria-label="Delete run"
                        title={
                          isActive(selectedRun.status)
                            ? "Stop this run before deleting it"
                            : "Delete run"
                        }
                        disabled={isActive(selectedRun.status)}
                        onClick={() => setDeleteDialogOpen(true)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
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
                  <details className="mt-3 text-xs text-muted-foreground">
                    <summary className="cursor-pointer">Technical run IDs</summary>
                    <p className="mono mt-2 break-all">Run: {selectedRun.id}</p>
                    <p className="mono mt-1 break-all">Correlation: {selectedRun.correlation_id}</p>
                  </details>
                </div>
                <RunVisualization run={selectedRun} approvals={approvals} />
                <section className="panel mt-3 p-4">
                  <h3 className="text-xs font-semibold">Technical event history</h3>
                  <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                    {selectedRun.events.map((event) => (
                      <div
                        key={event.id}
                        className="rounded-xl border border-border bg-white/50 p-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="mono text-[10px] font-semibold">{event.event_type}</p>
                          <p className="mono text-[9px] text-muted-foreground">
                            <MetaList
                              items={[
                                `#${event.sequence}`,
                                new Date(event.created_at).toLocaleString(),
                              ]}
                            />
                          </p>
                        </div>
                        <pre className="mt-2 overflow-auto whitespace-pre-wrap text-[9px] text-muted-foreground">
                          {JSON.stringify(event.payload, null, 2)}
                        </pre>
                      </div>
                    ))}
                    {!selectedRun.events.length ? (
                      <p className="text-xs text-muted-foreground">No run events recorded.</p>
                    ) : null}
                  </div>
                </section>
              </main>
            ) : null}
          </div>
        </>
      ) : null}

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete run?</DialogTitle>
            <DialogDescription>
              This permanently removes the selected run, its node evidence, events and approvals.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button
              variant="outline"
              disabled={deletingRun}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletingRun}
              onClick={() => void deleteSelectedRun()}
            >
              {deletingRun ? "Deleting..." : "Delete run"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={stopDialogOpen} onOpenChange={setStopDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Stop this run?</DialogTitle>
            <DialogDescription>
              Orchestra will stop scheduling steps and request cancellation of the current task. An
              external operation that has already started may still finish. You can delete the run
              afterward.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button
              variant="outline"
              disabled={stoppingRun}
              onClick={() => setStopDialogOpen(false)}
            >
              Keep running
            </Button>
            <Button
              variant="destructive"
              disabled={stoppingRun}
              onClick={() => void stopSelectedRun()}
            >
              {stoppingRun ? "Stopping..." : "Stop run"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
