import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import type { SavedWorkflow } from "@/features/workflow/types";
import { workflowService, workflowsChangedEvent } from "@/features/workflow/workflow-service";
import { workflowTemplates } from "@/lib/orchestra-data";

export const Route = createFileRoute("/workflows/templates")({
  head: () => ({
    meta: [
      { title: "Workflow templates — Orchestra" },
      {
        name: "description",
        content:
          "Pre-built governed pipelines: AWS microservice, EKS cluster, database provisioning, GitOps sync and serverless API.",
      },
      { property: "og:title", content: "Workflow templates — Orchestra" },
      {
        property: "og:description",
        content: "Start from a vetted pipeline instead of a blank canvas.",
      },
    ],
  }),
  component: TemplatesPage,
});

function TemplatesPage() {
  const [savedWorkflows, setSavedWorkflows] = useState<SavedWorkflow[]>([]);

  useEffect(() => {
    const refresh = () => setSavedWorkflows(workflowService.listSaved());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(workflowsChangedEvent, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(workflowsChangedEvent, refresh);
    };
  }, []);

  return (
    <AppShell title="Workflow templates" breadcrumb={["workflows", "templates"]}>
      <SectionTitle
        title="Your workflows"
        description="Workflows saved from the canvas are available here"
      />
      {savedWorkflows.length ? (
        <div className="mb-7 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {savedWorkflows.map((saved) => (
            <div key={saved.workflow.id} className="panel flex flex-col p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display truncate text-sm font-semibold">{saved.workflow.name}</p>
                <Pill variant={saved.status === "published" ? "success" : "neutral"}>
                  {saved.status}
                </Pill>
              </div>
              <p className="mt-2 flex-1 text-xs text-muted-foreground">
                Saved workflow v{saved.workflow.version}
              </p>
              <p className="mono mt-3 text-[10px] text-muted-foreground">
                {saved.workflow.nodes.length} nodes · {saved.workflow.edges.length} relationships
              </p>
              <p className="mono mt-1 text-[9px] text-muted-foreground">
                Saved {new Date(saved.savedAt).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel mb-7 p-5 text-xs text-muted-foreground">
          Save a configured workflow from the canvas and it will appear here.
        </div>
      )}

      <SectionTitle
        title="Vetted pipelines"
        description="Every template ships with policy, cost and approval nodes wired in"
      />
      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {workflowTemplates.map((t) => (
          <div key={t.id} className="panel flex flex-col p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-sm font-semibold">{t.name}</p>
              <Pill variant="info">{t.category}</Pill>
            </div>
            <p className="mt-2 flex-1 text-xs text-muted-foreground">{t.description}</p>
            <p className="mono mt-3 text-[10px] text-muted-foreground">
              {t.nodes} nodes · {t.runs} runs
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => toast.success(`${t.name} cloned to canvas`)}
            >
              Use template
            </Button>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
