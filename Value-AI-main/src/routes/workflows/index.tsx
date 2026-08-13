import { createFileRoute } from "@tanstack/react-router";

import { WorkflowCanvas } from "@/features/workflow/WorkflowCanvas";

export const Route = createFileRoute("/workflows/")({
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
  component: WorkflowCanvas,
});
