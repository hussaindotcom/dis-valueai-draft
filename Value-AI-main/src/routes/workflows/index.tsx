import { createFileRoute } from "@tanstack/react-router";

import { WorkflowCanvas } from "@/features/workflow/WorkflowCanvas";

export const Route = createFileRoute("/workflows/")({
  validateSearch: (search: Record<string, unknown>): { workflowId?: string; runId?: string } => ({
    ...(typeof search["workflowId"] === "string" ? { workflowId: search["workflowId"] } : {}),
    ...(typeof search["runId"] === "string" ? { runId: search["runId"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "My workflow — Value AI" },
      {
        name: "description",
        content:
          "Build, connect, validate, save, and run Value AI workflows on an interactive canvas.",
      },
    ],
  }),
  component: WorkflowCanvasRoute,
});

function WorkflowCanvasRoute() {
  const { workflowId, runId } = Route.useSearch();
  return <WorkflowCanvas {...(workflowId ? { workflowId } : {})} {...(runId ? { runId } : {})} />;
}
