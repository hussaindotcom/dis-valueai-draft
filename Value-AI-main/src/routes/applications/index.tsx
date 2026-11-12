import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search, Sparkle } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { platformApi, type SoftwareComponent } from "@/lib/platform-api";
import { hasPermission, isViewerOnly } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";

export const Route = createFileRoute("/applications/")({
  head: () => ({
    meta: [
      { title: "Applications — Orchestra" },
      {
        name: "description",
        content:
          "Every application Orchestra manages: runtime, owning team, environments, policy posture, drift and monthly cost.",
      },
      { property: "og:title", content: "Applications — Orchestra" },
      {
        property: "og:description",
        content:
          "Create applications from intent and track environments, policy and cost per service.",
      },
    ],
  }),
  component: ApplicationsPage,
});

const wizardSteps = ["Identity", "Repository", "Environment", "Resources", "Review"];
const resourceOptions = ["PostgreSQL", "Redis", "S3 bucket", "SQS queue", "OpenSearch", "DynamoDB"];

function ApplicationsPage() {
  const { data: user } = useAuthenticatedUser();
  const canCreateApplication = hasPermission(user, "application:create") && !isViewerOnly(user);
  const [query, setQuery] = useState("");
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(["PostgreSQL", "Redis"]);
  const [name, setName] = useState("");
  const [components, setComponents] = useState<SoftwareComponent[]>([]);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    let active = true;
    platformApi
      .listComponents()
      .then((records) => {
        if (active) setComponents(records);
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogError(error instanceof Error ? error.message : "Unable to load applications.");
        }
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return components.filter((component) =>
      `${component.name} ${component.repository_workspace} ${component.repository_slug} ${component.owner} ${component.runtime}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [components, query]);

  const toggle = (r: string) =>
    setPicked((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]));

  return (
    <AppShell
      title="Applications"
      breadcrumb={["valuemomentum", "applications"]}
      actions={
        canCreateApplication ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1.5">
                <Plus className="size-4" /> Create application
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl bg-surface">
              <DialogHeader>
                <DialogTitle>Create application</DialogTitle>
                <DialogDescription>
                  Describe the intent. Orchestra selects modules, generates the workflow and
                  enforces policy.
                </DialogDescription>
              </DialogHeader>

              <ol className="flex flex-wrap items-center gap-2">
                {wizardSteps.map((s, i) => (
                  <li key={s} className="flex items-center gap-2">
                    <button
                      onClick={() => setStep(i)}
                      className={
                        i <= step
                          ? "mono flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] text-primary"
                          : "mono flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground"
                      }
                    >
                      {i < step ? <Check className="size-3" /> : <span>{i + 1}</span>}
                      {s}
                    </button>
                  </li>
                ))}
              </ol>

              <div className="min-h-52 space-y-4 rounded-lg border border-border bg-background/50 p-4">
                {step === 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="app-name">Application name</Label>
                      <Input
                        id="app-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="payments-api"
                        className="mono bg-surface"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Runtime</Label>
                      <Select defaultValue="node22">
                        <SelectTrigger className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="node22">Node.js 22</SelectItem>
                          <SelectItem value="py312">Python 3.12</SelectItem>
                          <SelectItem value="go123">Go 1.23</SelectItem>
                          <SelectItem value="java21">Java 21</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="app-desc">Intent</Label>
                      <Textarea
                        id="app-desc"
                        placeholder="Payments API serving card and wallet charges, internal traffic only."
                        className="bg-surface"
                      />
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Git provider</Label>
                      <Select defaultValue="github">
                        <SelectTrigger className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="github">GitHub</SelectItem>
                          <SelectItem value="gitlab">GitLab</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="repo">Repository</Label>
                      <Input
                        id="repo"
                        defaultValue={`valuemomentum/${name || "payments-api"}`}
                        className="mono bg-surface"
                      />
                    </div>
                    <p className="mono sm:col-span-2 text-[11px] text-muted-foreground">
                      Orchestra will create the repo, seed CI, register a webhook and pin Terraform
                      modules by Git tag.
                    </p>
                  </div>
                )}

                {step === 2 && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Environment</Label>
                      <Select defaultValue="prod">
                        <SelectTrigger className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dev">dev</SelectItem>
                          <SelectItem value="staging">staging</SelectItem>
                          <SelectItem value="prod">prod</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Region</Label>
                      <Select defaultValue="ap-southeast-1">
                        <SelectTrigger className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ap-southeast-1">ap-southeast-1</SelectItem>
                          <SelectItem value="us-east-1">us-east-1</SelectItem>
                          <SelectItem value="eu-west-1">eu-west-1</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Exposure</Label>
                      <Select defaultValue="internal">
                        <SelectTrigger className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="internal">Internal ALB</SelectItem>
                          <SelectItem value="external">Public ALB + WAF</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {resourceOptions.map((r) => (
                      <label
                        key={r}
                        className="flex items-center gap-2.5 rounded-md border border-border bg-surface p-2.5 text-sm"
                      >
                        <Checkbox checked={picked.includes(r)} onCheckedChange={() => toggle(r)} />
                        {r}
                      </label>
                    ))}
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-2">
                    <Pill variant="info">
                      <Sparkle className="size-3" /> AI generated architecture
                    </Pill>
                    <ul className="space-y-1">
                      {[
                        "aws.vpc production · 3 AZ private subnets",
                        "aws.eks production · managed nodegroup, IRSA",
                        ...picked.map((p) => `${p} · encrypted, backed up, secret rotated`),
                        "aws.alb internal · TLS 1.2+",
                        "aws.cloudwatch · dashboards and alarms",
                      ].map((l) => (
                        <li key={l} className="mono flex gap-2 text-[11px] text-muted-foreground">
                          <span className="text-primary">›</span>
                          {l}
                        </li>
                      ))}
                    </ul>
                    <p className="mono text-[11px] text-muted-foreground">
                      estimated cost $4,820/month · 18 policies · approval required before apply
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-between gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={step === 0}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Back
                </Button>
                {step < wizardSteps.length - 1 ? (
                  <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                    Continue
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      setOpen(false);
                      setStep(0);
                      toast.success("Workflow generated", {
                        description: "payments-deploy created · awaiting approval before apply",
                      });
                    }}
                  >
                    Generate workflow
                  </Button>
                )}
              </div>
            </DialogContent>
          </Dialog>
        ) : null
      }
    >
      <div className="space-y-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, project, owner"
            className="pl-8 bg-surface"
          />
        </div>

        <SectionTitle
          title={catalogLoading ? "Loading applications" : `${filtered.length} applications`}
          description="Services registered by Orchestra onboarding workflows"
        />

        {catalogError ? (
          <div className="panel border-destructive/40 p-4 text-sm text-destructive">
            {catalogError}
          </div>
        ) : null}

        {!catalogLoading && !catalogError && components.length === 0 ? (
          <div className="panel p-6">
            <p className="text-sm font-medium">No applications have been onboarded yet.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Run the Onboard an existing service golden path to register the first component.
            </p>
            <Button asChild size="sm" variant="outline" className="mt-4">
              <Link to="/workflows/templates">Open golden paths</Link>
            </Button>
          </div>
        ) : null}

        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((component) => (
            <Link
              key={component.id}
              to="/applications/$appId"
              params={{ appId: component.id }}
              className="panel block p-4 transition-colors hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="mono text-sm font-semibold">{component.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {component.repository_workspace} · {component.runtime} · {component.owner}
                  </p>
                </div>
                <Pill variant="success">{component.status}</Pill>
              </div>
              <p className="mono mt-2 truncate text-xs text-primary">{component.repository_url}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <Pill variant="info">{component.scm_provider}</Pill>
                <Pill>{component.lifecycle}</Pill>
                <Pill>{component.runtime}</Pill>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 mono text-[11px] text-muted-foreground">
                <div>
                  <p className="truncate text-foreground">{component.repository_slug}</p>
                  <p>repository</p>
                </div>
                <div>
                  <p className="text-foreground">
                    {new Date(component.updated_at).toLocaleString()}
                  </p>
                  <p>last registered</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
