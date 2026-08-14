import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { workflowService, workflowsChangedEvent } from "@/features/workflow/workflow-service";
import type { SavedWorkflow, TemplatePlane } from "@/features/workflow/types";
import { templatePlanes } from "@/features/workflow/types";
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

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function exportTemplate(template: SavedWorkflow) {
  const exportPayload = {
    templateId: template.templateId,
    name: template.workflow.name,
    plane: template.plane,
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
    version: template.workflow.version,
    status: template.status,
    nodes: template.workflow.nodes,
    edges: template.workflow.edges,
  };
  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const filename = template.workflow.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  anchor.href = url;
  anchor.download = `${filename || "workflow-template"}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function TemplatesPage() {
  const navigate = useNavigate();
  const [savedWorkflows, setSavedWorkflows] = useState<SavedWorkflow[]>([]);
  const [selectedPlane, setSelectedPlane] = useState<TemplatePlane>("Integration Plane");
  const [templateToDelete, setTemplateToDelete] = useState<SavedWorkflow | null>(null);

  const refresh = () => setSavedWorkflows(workflowService.listSaved());

  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener(workflowsChangedEvent, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(workflowsChangedEvent, refresh);
    };
  }, []);

  const filteredWorkflows = useMemo(
    () => savedWorkflows.filter((template) => template.plane === selectedPlane),
    [savedWorkflows, selectedPlane],
  );

  const deleteSelectedTemplate = async () => {
    if (!templateToDelete) return;
    const deletedName = templateToDelete.workflow.name;
    try {
      await workflowService.delete(templateToDelete.templateId);
      setTemplateToDelete(null);
      refresh();
      toast.success(`${deletedName} deleted`, {
        description: "Other templates were not changed.",
      });
    } catch (error) {
      toast.error("Unable to delete template", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  return (
    <AppShell title="Workflow templates" breadcrumb={["workflows", "templates"]}>
      <SectionTitle
        title="Your workflows"
        description="Open, update, export, or remove saved canvas workflows"
        action={
          <Select
            value={selectedPlane}
            onValueChange={(value) => setSelectedPlane(value as TemplatePlane)}
          >
            <SelectTrigger className="w-[210px] bg-surface" aria-label="Filter templates by plane">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {templatePlanes.map((plane) => (
                <SelectItem key={plane} value={plane}>
                  {plane}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {filteredWorkflows.length ? (
        <div className="mb-7 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {filteredWorkflows.map((template) => (
            <div key={template.templateId} className="panel flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-display min-w-0 truncate text-sm font-semibold">
                  {template.workflow.name}
                </p>
                <Pill variant={template.status === "published" ? "success" : "neutral"}>
                  {template.status}
                </Pill>
              </div>
              <p className="mt-2 text-xs font-medium text-primary">{template.plane}</p>
              <div className="mono mt-3 space-y-1 text-[10px] text-muted-foreground">
                <p>Created: {dateFormatter.format(new Date(template.createdAt))}</p>
                <p>Last Updated: {dateFormatter.format(new Date(template.updatedAt))}</p>
                <p>
                  {template.workflow.nodes.length} nodes · {template.workflow.edges.length}{" "}
                  relationships
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                <Button
                  size="sm"
                  onClick={() => {
                    workflowService.selectForCanvas(template.templateId);
                    void navigate({ to: "/workflows" });
                  }}
                  className="gap-1.5"
                >
                  <ExternalLink className="size-3.5" /> Open on Canvas
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    exportTemplate(template);
                    toast.success(`${template.workflow.name} exported`);
                  }}
                  className="gap-1.5"
                >
                  <Download className="size-3.5" /> Export JSON
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setTemplateToDelete(template)}
                  className="gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel mb-7 p-5 text-xs text-muted-foreground">
          No saved templates are available under {selectedPlane}.
        </div>
      )}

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

      <AlertDialog
        open={templateToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setTemplateToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this template?</AlertDialogTitle>
            <AlertDialogDescription>
              Only {templateToDelete?.workflow.name ?? "this selected template"} will be deleted.
              Other templates will remain unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void deleteSelectedTemplate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
