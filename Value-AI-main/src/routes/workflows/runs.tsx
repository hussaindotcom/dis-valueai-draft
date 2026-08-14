import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle, StatusPill } from "@/components/orchestra/primitives";
import { workflowRuns } from "@/lib/orchestra-data";
import type { SavedWorkflowRun } from "@/features/workflow/types";
import { workflowService, workflowsChangedEvent } from "@/features/workflow/workflow-service";

export const Route = createFileRoute("/workflows/runs")({
  head: () => ({
    meta: [
      { title: "Workflow runs — Orchestra" },
      {
        name: "description",
        content:
          "Durable workflow run history with per-step status, triggers, actors and durations.",
      },
      { property: "og:title", content: "Workflow runs — Orchestra" },
      { property: "og:description", content: "Inspect every DAG execution step by step." },
    ],
  }),
  component: RunsPage,
});

function RunsPage() {
  const [savedRuns, setSavedRuns] = useState<SavedWorkflowRun[]>([]);

  useEffect(() => {
    const refresh = () => setSavedRuns(workflowService.listRuns());
    refresh();
    window.addEventListener(workflowsChangedEvent, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(workflowsChangedEvent, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return (
    <AppShell title="Workflow runs" breadcrumb={["workflows", "runs"]}>
      <SectionTitle title="Run history" description="Durable executions with replayable steps" />
      <div className="space-y-3">
        {savedRuns.map((run) => (
          <Link
            key={run.id}
            to="/workflows"
            search={{ workflowId: run.workflowId, runId: run.id }}
            className="panel block p-4 transition-transform duration-300 hover:scale-[1.008]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-xs text-primary">{run.id}</span>
              <span className="text-sm font-semibold">{run.workflowName}</span>
              <Pill variant="info">canvas run</Pill>
              <span className="mono text-[11px] text-muted-foreground">
                {new Date(run.startedAt).toLocaleString()}
              </span>
              <div className="ml-auto">
                <StatusPill status={run.status} />
              </div>
            </div>
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
              {run.payload.workflow.nodes.map((node) => {
                const status = run.nodeStatuses[node.id] ?? "pending";
                return (
                  <div
                    key={node.id}
                    className="flex items-center gap-2 rounded-xl border border-white/55 bg-white/25 px-2.5 py-1.5"
                  >
                    <span className="mono flex-1 truncate text-[11px]">{node.label}</span>
                    <Pill
                      variant={
                        status === "succeeded"
                          ? "success"
                          : status === "failed"
                            ? "danger"
                            : status === "running"
                              ? "warning"
                              : "neutral"
                      }
                    >
                      {status}
                    </Pill>
                  </div>
                );
              })}
            </div>
          </Link>
        ))}
        {workflowRuns.map((run) => (
          <div key={run.id} className="panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-xs text-primary">{run.id}</span>
              <span className="text-sm">{run.workflow}</span>
              <Pill>
                {run.app} · {run.env}
              </Pill>
              <Pill variant="info">{run.trigger}</Pill>
              <span className="mono text-[11px] text-muted-foreground">{run.actor}</span>
              <div className="ml-auto flex items-center gap-2">
                <span className="mono text-[11px] text-muted-foreground">
                  {run.started} · {run.duration}
                </span>
                <StatusPill status={run.status} />
              </div>
            </div>
            <div className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
              {run.steps.map((s) => (
                <div
                  key={s.name}
                  className="flex items-center gap-2 rounded-md border border-border bg-background/50 px-2.5 py-1.5"
                >
                  <span className="mono flex-1 truncate text-[11px]">{s.name}</span>
                  <span className="mono text-[10px] text-muted-foreground">{s.duration}</span>
                  <StatusPill status={s.status} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
