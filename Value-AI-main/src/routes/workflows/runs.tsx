import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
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
