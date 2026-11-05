import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { organization } from "@/lib/orchestra-data";
import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Orchestra" },
      {
        name: "description",
        content:
          "Organization, cloud accounts, integrations and platform guardrail settings for Orchestra.",
      },
      { property: "og:title", content: "Settings — Orchestra" },
      {
        property: "og:description",
        content: "Configure cloud accounts, integrations and guardrails.",
      },
    ],
  }),
  component: SettingsPage,
});

const integrations = [
  { name: "GitHub", status: "connected", detail: "valuemomentum org · 24 repos" },
  { name: "GitLab", status: "connected", detail: "self-managed · 6 repos" },
  { name: "Slack", status: "connected", detail: "#platform-deploys" },
  { name: "Jira", status: "connected", detail: "project PLAT" },
  { name: "AWS", status: "connected", detail: `${organization.cloudAccounts} accounts · OIDC` },
];

function SettingsPage() {
  const { data: user } = useAuthenticatedUser();
  const canChangeGuardrails = hasPermission(user, "guardrails:change");
  return (
    <AppShell title="Settings" breadcrumb={["govern", "settings"]}>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="panel p-4">
          <SectionTitle title="Organization" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="org">Name</Label>
              <Input id="org" defaultValue={organization.name} className="bg-background" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" defaultValue={organization.slug} className="mono bg-background" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {organization.regions.map((r) => (
              <Pill key={r} variant="info">
                {r}
              </Pill>
            ))}
          </div>
        </div>

        <div className="panel p-4">
          <SectionTitle title="Integrations" description="OIDC-based, no long-lived credentials" />
          <div className="space-y-2">
            {integrations.map((i) => (
              <div
                key={i.name}
                className="flex items-center gap-2 rounded-md border border-border bg-background/40 p-2.5"
              >
                <span className="text-xs">{i.name}</span>
                <span className="mono text-[10px] text-muted-foreground">{i.detail}</span>
                <Pill variant="success" className="ml-auto">
                  {i.status}
                </Pill>
              </div>
            ))}
          </div>
        </div>

        <div className="panel p-4 xl:col-span-2">
          <SectionTitle title="Guardrails" description="Platform-wide enforcement defaults" />
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ["Require approval for production applies", true],
              ["Block plans failing critical policies", true],
              ["Auto-approve dev and staging", true],
              ["Drift reconcile every 6 hours", true],
              ["Allow unverified Terraform modules", false],
              ["Notify Slack on every apply", true],
            ].map(([label, on]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between rounded-md border border-border bg-background/40 p-3"
              >
                <span className="text-xs">{label}</span>
                <Switch defaultChecked={Boolean(on)} disabled={!canChangeGuardrails} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
