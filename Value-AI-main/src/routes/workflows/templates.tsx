import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { workflowTemplates } from "@/lib/orchestra-data";

export const Route = createFileRoute("/workflows/templates")({
  head: () => ({
    meta: [
      { title: "Workflow templates — Orchestra" },
      {
        name: "description",
        content: "Pre-built governed pipelines: AWS microservice, EKS cluster, database provisioning, GitOps sync and serverless API.",
      },
      { property: "og:title", content: "Workflow templates — Orchestra" },
      { property: "og:description", content: "Start from a vetted pipeline instead of a blank canvas." },
    ],
  }),
  component: TemplatesPage,
});

function TemplatesPage() {
  return (
    <AppShell title="Workflow templates" breadcrumb={["workflows", "templates"]}>
      <SectionTitle title="Vetted pipelines" description="Every template ships with policy, cost and approval nodes wired in" />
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
