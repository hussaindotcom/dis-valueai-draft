import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/orchestra/AppShell";
import { MetaList, Metric, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { policyResults } from "@/lib/orchestra-data";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security & policy — Orchestra" },
      {
        name: "description",
        content:
          "OPA and Checkov policy results, RBAC roles, secrets posture and enforcement across every Terraform plan.",
      },
      { property: "og:title", content: "Security & policy — Orchestra" },
      {
        property: "og:description",
        content: "Guardrails evaluated before infrastructure reaches AWS.",
      },
    ],
  }),
  component: SecurityPage,
});

const roles = [
  { role: "platform.admin", members: 4, scope: "organization" },
  { role: "environment.approver", members: 9, scope: "prod environments" },
  { role: "application.developer", members: 46, scope: "own applications" },
  { role: "auditor.readonly", members: 3, scope: "read-only, all audit" },
];

export function SecurityPage() {
  return (
    <AppShell title="Security & policy" breadcrumb={["govern", "security"]}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Policies enforced" value="42" hint="OPA 31, Checkov 11" />
          <Metric label="Pass rate (7d)" value="96.4%" hint="+1.2%" trend="up" />
          <Metric label="Open findings" value="2" hint="1 warn, 1 fail" trend="down" />
          <Metric label="Secrets rotated" value="18/18" hint="all within 90d" />
        </div>

        <div className="panel p-4">
          <SectionTitle
            title="Latest policy evaluation"
            description="Every plan is gated on these rules"
          />
          <div className="space-y-2">
            {policyResults.map((p) => (
              <div
                key={p.name}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-2.5"
              >
                <span className="mono text-xs">{p.name}</span>
                <Pill>{p.engine}</Pill>
                <Pill
                  variant={
                    p.severity === "critical" || p.severity === "high" ? "danger" : "neutral"
                  }
                >
                  {p.severity}
                </Pill>
                <span className="mono ml-auto text-[11px] text-muted-foreground">{p.target}</span>
                <Pill
                  variant={
                    p.status === "pass" ? "success" : p.status === "warn" ? "warning" : "danger"
                  }
                >
                  {p.status}
                </Pill>
              </div>
            ))}
          </div>
        </div>

        <div className="panel p-4">
          <SectionTitle title="RBAC" description="OIDC-backed roles scoped by environment" />
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.map((r) => (
              <div key={r.role} className="rounded-md border border-border bg-background/40 p-3">
                <p className="mono text-xs text-primary">{r.role}</p>
                <p className="mono mt-1 text-[10px] text-muted-foreground">
                  <MetaList items={[`${r.members} members`, r.scope]} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
