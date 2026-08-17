import { createFileRoute } from "@tanstack/react-router";

import { GoldenPathCanvas } from "@/features/workflow/GoldenPathCanvas";

export const Route = createFileRoute("/workflows/custom/$workflowId")({
  head: () => ({
    meta: [{ title: "Custom workflow — Orchestra" }],
  }),
  component: CustomWorkflowView,
});

function CustomWorkflowView() {
  const { workflowId } = Route.useParams();
  return <GoldenPathCanvas workflowId={workflowId} />;
}
