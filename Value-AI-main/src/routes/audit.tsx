import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/orchestra/AppShell";
import { MetaList, SectionTitle } from "@/components/orchestra/primitives";
import { auditEvents } from "@/lib/orchestra-data";

export const Route = createFileRoute("/audit")({
  head: () => ({
    meta: [
      { title: "Audit log — Orchestra" },
      {
        name: "description",
        content:
          "Immutable audit trail of every actor, action and infrastructure change in the platform.",
      },
      { property: "og:title", content: "Audit log — Orchestra" },
      {
        property: "og:description",
        content: "Who changed what, when, and with which policy result.",
      },
    ],
  }),
  component: AuditPage,
});

function AuditPage() {
  return (
    <AppShell title="Audit log" breadcrumb={["govern", "audit"]}>
      <div className="panel p-4">
        <SectionTitle title="Events" description="Append-only, exportable to your SIEM" />
        <div className="divide-y divide-border">
          {auditEvents.map((e, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 py-2.5">
              <span className="mono text-xs text-primary">{e.action}</span>
              <span className="mono text-xs">{e.resource}</span>
              <span className="mono ml-auto text-[11px] text-muted-foreground">
                <MetaList items={[e.actor, e.when]} />
              </span>
              <span className="mono w-full text-[10px] text-muted-foreground">{e.meta}</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
