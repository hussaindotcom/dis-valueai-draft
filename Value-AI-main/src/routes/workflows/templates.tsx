import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import type { SavedWorkflow } from "@/features/workflow/types";
import { workflowService, workflowsChangedEvent } from "@/features/workflow/workflow-service";
import { workflowTemplates } from "@/lib/orchestra-data";

const workflowCategories = [
  { id: "dev-control", label: "Dev Control", planes: ["Value AI", "Dev Plane"] },
  { id: "integration-plane", label: "Integration Plane", planes: ["Integration Plane"] },
  { id: "resource-plane", label: "Resource Plane", planes: ["Resource Plane"] },
  { id: "security-plane", label: "Security Plane", planes: ["Security Plane"] },
  { id: "observability", label: "Observability", planes: ["Observability Plane"] },
] as const;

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

function SavedWorkflowCard({ saved }: { saved: SavedWorkflow }) {
  return (
    <Link
      to="/workflows"
      search={{ workflowId: saved.workflow.id }}
      className="panel flex flex-col p-4 transition-transform duration-300 hover:scale-[1.015]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-display truncate text-sm font-semibold">{saved.workflow.name}</p>
        <Pill variant={saved.status === "published" ? "success" : "neutral"}>{saved.status}</Pill>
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
    </Link>
  );
}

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
        description="Workflows saved from the canvas are organized by plane"
      />
      <div className="mb-7 space-y-5">
        {workflowCategories.map((category) => {
          const workflows = savedWorkflows.filter((saved) => {
            const categorized = saved.workflow.nodes.some((node) =>
              category.planes.some((plane) => plane === node.plane),
            );
            const isLegacy = saved.workflow.nodes.some((node) => !("plane" in node));
            return categorized || (category.id === "integration-plane" && isLegacy);
          });

          return (
            <section key={category.id}>
              <div className="mb-2 flex items-center gap-2">
                <h3 className="font-display text-sm font-semibold">{category.label}</h3>
                <Pill variant="neutral">{workflows.length}</Pill>
              </div>
              {workflows.length ? (
                <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                  {workflows.map((saved) => (
                    <SavedWorkflowCard key={`${category.id}-${saved.workflow.id}`} saved={saved} />
                  ))}
                </div>
              ) : (
                <div className="panel px-4 py-3 text-xs text-muted-foreground">
                  No saved workflows in {category.label} yet.
                </div>
              )}
            </section>
          );
        })}
      </div>

      <SectionTitle
        title="Vetted pipelines"
        description="Every template ships with policy, cost and approval nodes wired in"
      />
      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {workflowTemplates.map((template) => (
          <div key={template.id} className="panel flex flex-col p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-sm font-semibold">{template.name}</p>
              <Pill variant="info">{template.category}</Pill>
            </div>
            <p className="mt-2 flex-1 text-xs text-muted-foreground">{template.description}</p>
            <p className="mono mt-3 text-[10px] text-muted-foreground">
              {template.nodes} nodes · {template.runs} runs
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => toast.success(`${template.name} cloned to canvas`)}
            >
              Use template
            </Button>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
