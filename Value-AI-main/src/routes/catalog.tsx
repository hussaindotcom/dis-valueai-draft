import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { platformApi, type PlatformCatalog } from "@/lib/platform-api";
import { CapabilityLifecyclePanel } from "@/features/workflow/CapabilityLifecyclePanel";

export const Route = createFileRoute("/catalog")({
  head: () => ({
    meta: [
      { title: "Catalog — Orchestra" },
      {
        name: "description",
        content: "Approved resources and delivery baselines exposed by the Orchestra backend.",
      },
    ],
  }),
  component: CatalogPage,
});

function CatalogPage() {
  const [catalog, setCatalog] = useState<PlatformCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    platformApi
      .getCatalog()
      .then((result) => {
        if (active) setCatalog(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Unable to load catalog.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell title="Catalog" breadcrumb={["govern", "catalog"]}>
      {error ? <div className="panel p-4 text-sm text-destructive">{error}</div> : null}
      {!catalog && !error ? (
        <div className="panel p-4 text-sm text-muted-foreground">Loading approved catalog…</div>
      ) : null}

      {catalog ? (
        <Tabs defaultValue="resources">
          <TabsList className="mono bg-surface text-[11px]">
            <TabsTrigger value="resources">Resource types</TabsTrigger>
            <TabsTrigger value="baselines">Delivery baselines</TabsTrigger>
            <TabsTrigger value="templates">Workflow templates</TabsTrigger>
            <TabsTrigger value="capabilities">Capabilities</TabsTrigger>
          </TabsList>

          <TabsContent value="resources" className="mt-4">
            <SectionTitle
              title="Approved resource types"
              description="Policy-constrained resources approved for platform workflows"
            />
            <div className="grid gap-3 lg:grid-cols-2">
              {catalog.resource_types.map((resource) => (
                <div key={resource.type} className="panel p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="mono text-sm text-primary">{resource.type}</p>
                    <div className="flex gap-1.5">
                      <Pill variant={resource.status === "verified" ? "success" : "warning"}>
                        {resource.status}
                      </Pill>
                      <Pill>{resource.owner}</Pill>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">{resource.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Cost guardrail: {resource.cost_policy}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {resource.classes.map((resourceClass) => (
                      <Pill key={resourceClass} variant="info">
                        {resourceClass}
                      </Pill>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="baselines" className="mt-4">
            <SectionTitle
              title="Approved delivery baselines"
              description="Versioned implementations used by real Orchestra workflows"
            />
            <div className="panel divide-y divide-border">
              {catalog.baselines.map((baseline) => (
                <div key={baseline.name} className="flex flex-wrap items-center gap-2 p-3">
                  <span className="mono text-sm">{baseline.name}</span>
                  <span className="mono text-xs text-primary">{baseline.version}</span>
                  <Pill variant={baseline.verified ? "success" : "warning"}>
                    {baseline.verified ? "verified" : "experimental"}
                  </Pill>
                  <span className="mono ml-auto truncate text-[11px] text-muted-foreground">
                    {baseline.implementation}
                  </span>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="templates" className="mt-4">
            <SectionTitle title="Workflow templates" />
            <div className="grid gap-3 lg:grid-cols-3">
              {catalog.workflow_templates.map((template) => (
                <div key={template.slug} className="panel p-4">
                  <p className="font-display text-sm font-semibold">{template.name}</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">{template.description}</p>
                  <div className="mt-2">
                    <Pill variant={template.status === "verified" ? "success" : "warning"}>
                      {template.status}
                    </Pill>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="capabilities" className="mt-4">
            <CapabilityLifecyclePanel />
          </TabsContent>
        </Tabs>
      ) : null}
    </AppShell>
  );
}
