import { createFileRoute } from "@tanstack/react-router";

import { WorkflowCanvas } from "@/features/workflow/WorkflowCanvas";

export const Route = createFileRoute("/workflows/")({
  head: () => ({
    meta: [
      { title: "My workflow — Orchestra" },
      {
        name: "description",
        content:
          "Build, connect, validate, save, and run Orchestra workflows on an interactive canvas.",
      },
    ],
  }),
  component: WorkflowCanvas,
});
