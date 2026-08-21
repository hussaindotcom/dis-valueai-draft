import { createFileRoute } from "@tanstack/react-router";

import { WorkflowCanvas } from "@/features/workflow/WorkflowCanvas";

export const Route = createFileRoute("/workflows/custom/$workflowId")({
  head: () => ({
    meta: [{ title: "Custom workflow — Orchestra" }],
  }),
  component: CustomWorkflowView,
});

function CustomWorkflowView() {
  const { workflowId } = Route.useParams();
  return <WorkflowCanvas workflowId={workflowId} />;
}
