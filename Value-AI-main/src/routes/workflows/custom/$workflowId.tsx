import { createFileRoute } from "@tanstack/react-router";

import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import { GoldenPathCanvas } from "@/features/workflow/GoldenPathCanvas";
import { WorkflowCanvas } from "@/features/workflow/WorkflowCanvas";

export const Route = createFileRoute("/workflows/custom/$workflowId")({
  head: () => ({
    meta: [{ title: "Custom workflow — Orchestra" }],
  }),
  component: CustomWorkflowView,
});

function CustomWorkflowView() {
  const { workflowId } = Route.useParams();
  const { data: user } = useAuthenticatedUser();
  if (!hasPermission(user, "workflow:saved:view")) {
    return <GoldenPathCanvas workflowId={workflowId} />;
  }
  return <WorkflowCanvas workflowId={workflowId} />;
}
