import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle, StatusPill } from "@/components/orchestra/primitives";
import { workflowRuns } from "@/lib/orchestra-data";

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
  return (
    <AppShell title="Workflow runs" breadcrumb={["workflows", "runs"]}>
      <SectionTitle title="Run history" description="Durable executions with replayable steps" />
      <div className="space-y-3">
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
