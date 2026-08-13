import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { approvals } from "@/lib/orchestra-data";

export const Route = createFileRoute("/approvals")({
  head: () => ({
    meta: [
      { title: "Approvals — Orchestra" },
      { name: "description", content: "Human approval gates for production infrastructure changes with cost delta, risk and planned resource changes." },
      { property: "og:title", content: "Approvals — Orchestra" },
      { property: "og:description", content: "Approve or reject Terraform plans before they reach AWS." },
    ],
  }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  return (
    <AppShell title="Approvals" breadcrumb={["workflows", "approvals"]}>
      <SectionTitle title="Pending decisions" description="Policy routed these plans to a human approver" />
      <div className="grid gap-3 xl:grid-cols-2">
        {approvals.map((a) => (
          <div key={a.id} className="panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-xs text-primary">{a.id}</span>
              <Pill>{a.app} · {a.env}</Pill>
              <Pill variant={a.risk === "high" ? "danger" : a.risk === "medium" ? "warning" : "success"}>
                {a.risk} risk
              </Pill>
              <span className="mono ml-auto text-[11px] text-muted-foreground">{a.requested}</span>
            </div>
            <p className="mt-2 text-sm">{a.summary}</p>
            <p className="mono mt-1 text-[11px] text-muted-foreground">
              {a.runId} · requested by {a.requestor} · cost impact +${a.costDelta}/mo
            </p>
            <ul className="mt-3 space-y-1">
              {a.changes.map((c) => (
                <li key={c.resource} className="mono flex items-center gap-2 rounded-md border border-border bg-background/50 px-2.5 py-1.5 text-[11px]">
                  <span
                    className={
                      c.action === "create" ? "text-success" : c.action === "destroy" ? "text-destructive" : "text-warning"
                    }
                  >
                    {c.action === "create" ? "+" : c.action === "destroy" ? "-" : "~"}
                  </span>
                  {c.resource}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => toast.success(`${a.id} approved`, { description: "terraform apply queued" })}>
                Approve
              </Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={() => toast.error(`${a.id} rejected`)}>
                Reject
              </Button>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
