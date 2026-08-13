import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { catalogResourceTypes, terraformModules, workflowTemplates } from "@/lib/orchestra-data";

export const Route = createFileRoute("/catalog")({
  head: () => ({
    meta: [
      { title: "Catalog — Orchestra" },
      { name: "description", content: "Approved resource types, pinned Terraform modules and workflow templates available to developers." },
      { property: "og:title", content: "Catalog — Orchestra" },
      { property: "og:description", content: "Golden paths: vetted resource classes and versioned Terraform modules." },
    ],
  }),
  component: CatalogPage,
});

function CatalogPage() {
  return (
    <AppShell title="Catalog" breadcrumb={["govern", "catalog"]}>
      <Tabs defaultValue="resources">
        <TabsList className="mono bg-surface text-[11px]">
          <TabsTrigger value="resources">Resource types</TabsTrigger>
          <TabsTrigger value="modules">Terraform modules</TabsTrigger>
          <TabsTrigger value="templates">Workflow templates</TabsTrigger>
        </TabsList>

        <TabsContent value="resources" className="mt-4">
          <SectionTitle title="Approved resource types" description="Each class maps to a hardened module and policy set" />
          <div className="grid gap-3 lg:grid-cols-2">
            {catalogResourceTypes.map((r) => (
              <div key={r.type} className="panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="mono text-sm text-primary">{r.type}</p>
                  <Pill>{r.owner}</Pill>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{r.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {r.classes.map((c) => (
                    <Pill key={c} variant="info">{c}</Pill>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="modules" className="mt-4">
          <SectionTitle title="Module registry" description="Synced from Git tags for reproducible applies" />
          <div className="panel divide-y divide-border">
            {terraformModules.map((m) => (
              <div key={m.name} className="flex flex-wrap items-center gap-2 p-3">
                <span className="mono text-sm">{m.name}</span>
                <span className="mono text-xs text-primary">{m.version}</span>
                <Pill variant={m.verified ? "success" : "warning"}>{m.verified ? "verified" : "unverified"}</Pill>
                <span className="mono ml-auto truncate text-[11px] text-muted-foreground">{m.source}</span>
                <span className="mono text-[11px] text-muted-foreground">{m.usedBy} apps</span>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="templates" className="mt-4">
          <SectionTitle title="Workflow templates" />
          <div className="grid gap-3 lg:grid-cols-3">
            {workflowTemplates.map((t) => (
              <div key={t.id} className="panel p-4">
                <p className="font-display text-sm font-semibold">{t.name}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">{t.description}</p>
                <p className="mono mt-2 text-[10px] text-muted-foreground">{t.nodes} nodes · {t.runs} runs</p>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
