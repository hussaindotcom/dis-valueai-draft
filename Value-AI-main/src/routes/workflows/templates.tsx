import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Boxes,
  Eye,
  Pencil,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  type GoldenPath,
  platformApi,
  platformApiUrl,
  type PlatformRun,
  type PlatformWorkflowDraft,
} from "@/lib/platform-api";

export const Route = createFileRoute("/workflows/templates")({
  head: () => ({
    meta: [
      { title: "Golden paths — Orchestra" },
      {
        name: "description",
        content: "Governed, preconfigured paths for the Orchestra platform.",
      },
    ],
  }),
  component: TemplatesPage,
});

function defaultsFor(path: GoldenPath): Record<string, string | boolean> {
  return Object.fromEntries(
    Object.entries(path.input_schema.properties).map(([key, property]) => [
      key,
      property.default ?? (property.type === "boolean" ? false : ""),
    ]),
  );
}

function interpolate(value: string, configuration: Record<string, string | boolean>) {
  return value.replace(/\{([^}]+)\}/g, (_match, key: string) =>
    String(configuration[key] ?? `{${key}}`),
  );
}

type AwsRdsRunConfiguration = {
  region: string;
  environment: string;
  instance_class: string;
  storage_gb: number;
};

const defaultAwsRdsRunConfiguration: AwsRdsRunConfiguration = {
  region: "us-east-1",
  environment: "staging",
  instance_class: "db.t3.micro",
  storage_gb: 20,
};

function DeploymentPreview({
  path,
  configuration,
}: {
  path: GoldenPath;
  configuration: Record<string, string | boolean>;
}) {
  const preview = path.workflow_definition.deployment_preview;
  if (!preview) return null;
  return (
    <aside className="rounded-2xl border border-info/25 bg-info/5 p-4">
      <div className="flex items-center gap-2">
        <Boxes className="size-4 text-info" />
        <div>
          <h3 className="text-sm font-semibold">What this path will change</h3>
          <p className="text-[10px] text-muted-foreground">
            Target: {interpolate(preview.target, configuration)}
          </p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {preview.changes.map((change, index) => (
          <div
            key={`${change.type}-${index}`}
            className="rounded-xl border border-white/70 bg-white/55 p-3 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold">{change.type}</span>
              <Pill variant="info">{change.operation}</Pill>
            </div>
            <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
              {interpolate(change.name, configuration)}
            </p>
          </div>
        ))}
      </div>
      {preview.warnings.map((warning) => (
        <p key={warning} className="mt-3 flex gap-2 text-[10px] leading-4 text-warning">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" /> {warning}
        </p>
      ))}
    </aside>
  );
}

function TemplatesPage() {
  const [paths, setPaths] = useState<GoldenPath[]>([]);
  const [customWorkflows, setCustomWorkflows] = useState<PlatformWorkflowDraft[]>([]);
  const [selected, setSelected] = useState<GoldenPath | null>(null);
  const [selectedCustom, setSelectedCustom] = useState<PlatformWorkflowDraft | null>(null);
  const [customConfiguration, setCustomConfiguration] = useState<AwsRdsRunConfiguration>(
    defaultAwsRdsRunConfiguration,
  );
  const [configuration, setConfiguration] = useState<Record<string, string | boolean>>({});
  const [workflowName, setWorkflowName] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [usingWorkflowId, setUsingWorkflowId] = useState<string | null>(null);
  const [workflowToDelete, setWorkflowToDelete] = useState<PlatformWorkflowDraft | null>(null);
  const [deletingWorkflow, setDeletingWorkflow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRun, setSubmittedRun] = useState<PlatformRun | null>(null);

  const loadPaths = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [goldenPaths, workflows] = await Promise.all([
        platformApi.listGoldenPaths(),
        platformApi.listWorkflows(),
      ]);
      const custom = workflows.filter((workflow) => workflow.golden_path_id === null);
      const drafts = await Promise.all(
        custom.map(async (workflow) => {
          try {
            return await platformApi.getWorkflowDraft(workflow.id);
          } catch {
            return {
              workflow,
              definition: {
                summary: String(
                  workflow.configuration["description"] ?? "Reusable Orchestra workflow.",
                ),
                nodes: [],
              },
            } satisfies PlatformWorkflowDraft;
          }
        }),
      );
      setPaths(goldenPaths);
      setCustomWorkflows(drafts);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Unable to reach the platform API.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPaths();
  }, [loadPaths]);

  const openPath = (path: GoldenPath) => {
    const defaults = defaultsFor(path);
    setSelected(path);
    setConfiguration(defaults);
    setWorkflowName(String(defaults["service_name"] ?? defaults["database_name"] ?? path.name));
    setSubmittedRun(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      const workflow = await platformApi.instantiate(selected.slug, workflowName, configuration);
      await platformApi.publish(workflow.id);
      const run = await platformApi.startRun(workflow.id);
      setSubmittedRun(run);
      toast.success("Golden-path run started", {
        description: "Provider integrations and platform policy steps are visible in run history.",
      });
    } catch (submitError) {
      toast.error("Unable to start golden path", {
        description: submitError instanceof Error ? submitError.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openCustomWorkflow = (draft: PlatformWorkflowDraft) => {
    if (draft.definition.nodes.some((node) => node.action === "configure_aws_rds")) {
      setSelectedCustom(draft);
      setCustomConfiguration(defaultAwsRdsRunConfiguration);
      return;
    }
    void startCustomWorkflow(draft, {});
  };

  const startCustomWorkflow = async (
    draft: PlatformWorkflowDraft,
    inputs: Record<string, unknown>,
  ) => {
    setUsingWorkflowId(draft.workflow.id);
    try {
      await platformApi.publish(draft.workflow.id);
      const run = await platformApi.startRun(draft.workflow.id, inputs);
      toast.success("Workflow run started", {
        description: `${draft.workflow.name} is now visible in live run history.`,
      });
      window.location.assign(`/workflows/runs?runId=${encodeURIComponent(run.id)}`);
    } catch (runError) {
      toast.error("Unable to use workflow", {
        description: runError instanceof Error ? runError.message : "Unknown error",
      });
      setUsingWorkflowId(null);
    }
  };

  const submitCustomWorkflow = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedCustom) return;
    await startCustomWorkflow(selectedCustom, customConfiguration);
  };

  const deleteCustomWorkflow = async () => {
    if (!workflowToDelete) return;
    setDeletingWorkflow(true);
    try {
      await platformApi.deleteWorkflow(workflowToDelete.workflow.id);
      setCustomWorkflows((current) =>
        current.filter((item) => item.workflow.id !== workflowToDelete.workflow.id),
      );
      setWorkflowToDelete(null);
      toast.success("Workflow deleted", {
        description: "It has been removed from Your workflows.",
      });
    } catch (deleteError) {
      toast.error("Unable to delete workflow", {
        description: deleteError instanceof Error ? deleteError.message : "Unknown error",
      });
    } finally {
      setDeletingWorkflow(false);
    }
  };

  return (
    <AppShell title="Golden paths" breadcrumb={["orchestrate", "golden paths"]}>
      <SectionTitle
        title="Preconfigured developer journeys"
        description="Backend-owned, versioned paths with persistent approvals and integration evidence"
        action={<Pill variant="info">{paths.length} golden paths</Pill>}
      />
      {error ? (
        <div className="panel mb-5 border-destructive/30 p-5">
          <p className="text-sm font-medium text-destructive">Platform API unavailable</p>
          <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          <p className="mono mt-2 text-[10px] text-muted-foreground">{platformApiUrl}</p>
          <Button
            size="sm"
            variant="outline"
            className="mt-3 gap-1.5"
            onClick={() => void loadPaths()}
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      ) : null}

      {loading ? (
        <div className="panel p-5 text-sm text-muted-foreground">Loading golden paths…</div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {paths.map((path) => (
          <article key={path.id} className="panel flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="grid size-9 place-items-center rounded-lg border border-primary/20 bg-primary/8 text-primary">
                <ShieldCheck className="size-4" />
              </div>
              <Pill variant="info">{path.category}</Pill>
            </div>
            <h3 className="mt-4 text-base font-semibold">{path.name}</h3>
            <p className="mt-2 flex-1 text-xs leading-5 text-muted-foreground">
              {path.description}
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
              <span className="mono text-[10px] text-muted-foreground">
                v{path.version} · {path.workflow_definition.nodes.length} steps
              </span>
              <Pill>
                {path.workflow_definition.nodes.some((node) => node.executor === "agent")
                  ? "integrated"
                  : "platform-managed"}
              </Pill>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button asChild size="sm" variant="outline" className="gap-1.5">
                <Link to="/workflows/golden-paths/$slug" params={{ slug: path.slug }}>
                  <Eye className="size-3.5" /> View
                </Link>
              </Button>
              <Button size="sm" className="gap-1.5" onClick={() => openPath(path)}>
                <Play className="size-3.5" /> Use path
              </Button>
            </div>
          </article>
        ))}
      </div>

      {customWorkflows.length ? (
        <section className="mt-8">
          <SectionTitle
            title="Your workflows"
            description="Published reusable workflows created and configured in Orchestra"
            action={<Pill>{customWorkflows.length} custom</Pill>}
          />
          <div className="grid gap-4 lg:grid-cols-3">
            {customWorkflows.map((draft) => {
              const workflow = draft.workflow;
              const description = String(
                workflow.configuration["description"] ||
                  draft.definition.summary ||
                  "Reusable custom workflow configured in Orchestra.",
              );
              return (
                <article key={workflow.id} className="panel flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid size-9 place-items-center rounded-lg border border-primary/20 bg-primary/8 text-primary">
                      <Pencil className="size-4" />
                    </div>
                    <Pill variant="info">custom</Pill>
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{workflow.name}</h3>
                  <p className="mt-2 flex-1 text-xs leading-5 text-muted-foreground">
                    {description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <span className="mono text-[10px] text-muted-foreground">
                      v1.0.0 · {draft.definition.nodes.length} steps
                    </span>
                    <Pill>{workflow.status}</Pill>
                    <p className="hidden">
                      {workflow.status} · {new Date(workflow.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <Link to="/workflows/custom/$workflowId" params={{ workflowId: workflow.id }}>
                        <Eye className="size-3.5" /> View
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      className="gap-1.5"
                      disabled={usingWorkflowId === workflow.id}
                      onClick={() => openCustomWorkflow(draft)}
                    >
                      <Play className="size-3.5" />
                      {usingWorkflowId === workflow.id ? "Starting…" : "Use path"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-destructive hover:text-destructive"
                      onClick={() => setWorkflowToDelete(draft)}
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {selected ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4 backdrop-blur-sm">
          <div className="panel max-h-[92vh] w-full max-w-5xl overflow-y-auto p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Pill variant="info">{selected.category}</Pill>
                <h2 className="mt-2 text-lg font-semibold">{selected.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selected.workflow_definition.summary}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Close"
                onClick={() => setSelected(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            {submittedRun ? (
              <div className="mt-5 rounded-lg border border-success/30 bg-success/8 p-4">
                <p className="text-sm font-medium text-success">Run accepted by the backend</p>
                <p className="mono mt-1 text-[10px] text-muted-foreground">{submittedRun.id}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  The run is persisted. Approval nodes pause execution, and integration steps record
                  real external evidence.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link to="/workflows/runs" search={{ runId: submittedRun.id }}>
                    View live run
                  </Link>
                </Button>
              </div>
            ) : (
              <form className="mt-5" onSubmit={(event) => void submit(event)}>
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.9fr)]">
                  <div className="space-y-4">
                    <label className="block text-xs font-medium">
                      Workflow name
                      <Input
                        className="mt-1.5"
                        required
                        value={workflowName}
                        onChange={(event) => setWorkflowName(event.target.value)}
                      />
                    </label>
                    {Object.entries(selected.input_schema.properties)
                      .filter(([key]) => key !== "simulate_failure")
                      .map(([key, property]) => (
                        <label key={key} className="block text-xs font-medium">
                          {property.type === "boolean" ? (
                            <span className="flex items-center gap-2 rounded-md border border-border p-3">
                              <input
                                type="checkbox"
                                checked={Boolean(configuration[key])}
                                onChange={(event) =>
                                  setConfiguration((current) => ({
                                    ...current,
                                    [key]: event.target.checked,
                                  }))
                                }
                              />
                              <span>
                                {property.title}
                                <span className="block text-[10px] font-normal text-muted-foreground">
                                  Enables the optional policy validation condition.
                                </span>
                              </span>
                            </span>
                          ) : (
                            <>
                              {property.title}
                              {property.enum ? (
                                <select
                                  className="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                  required={selected.input_schema.required?.includes(key)}
                                  value={String(configuration[key] ?? "")}
                                  onChange={(event) =>
                                    setConfiguration((current) => ({
                                      ...current,
                                      [key]: event.target.value,
                                    }))
                                  }
                                >
                                  {property.default === undefined ? (
                                    <option value="" disabled>
                                      Select…
                                    </option>
                                  ) : null}
                                  {property.enum.map((option) => (
                                    <option key={option}>{option}</option>
                                  ))}
                                </select>
                              ) : (
                                <Input
                                  className="mt-1.5"
                                  required={selected.input_schema.required?.includes(key)}
                                  value={String(configuration[key] ?? "")}
                                  onChange={(event) =>
                                    setConfiguration((current) => ({
                                      ...current,
                                      [key]: event.target.value,
                                    }))
                                  }
                                />
                              )}
                            </>
                          )}
                        </label>
                      ))}
                    <div className="rounded-md border border-info/25 bg-info/5 p-3 text-xs text-muted-foreground">
                      Starting the run generates the exact plan. No external change is applied until
                      its approval step succeeds.
                    </div>
                  </div>
                  <DeploymentPreview path={selected} configuration={configuration} />
                </div>
                <Button className="mt-5 w-full gap-1.5" disabled={submitting}>
                  <Play className="size-3.5" />{" "}
                  {submitting ? "Creating run…" : "Confirm and start run"}
                </Button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {selectedCustom ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4 backdrop-blur-sm">
          <div className="panel w-full max-w-xl p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Pill variant="info">AWS RDS</Pill>
                <h2 className="mt-2 text-lg font-semibold">Run {selectedCustom.workflow.name}</h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Configure the managed database request that Orchestra will send to the Score
                  integration.
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Close"
                disabled={usingWorkflowId === selectedCustom.workflow.id}
                onClick={() => setSelectedCustom(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={(event) => void submitCustomWorkflow(event)}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium">
                  Region
                  <Input
                    className="mt-1.5"
                    required
                    value={customConfiguration.region}
                    onChange={(event) =>
                      setCustomConfiguration((current) => ({
                        ...current,
                        region: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="block text-xs font-medium">
                  Environment
                  <Input
                    className="mt-1.5"
                    required
                    value={customConfiguration.environment}
                    onChange={(event) =>
                      setCustomConfiguration((current) => ({
                        ...current,
                        environment: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="block text-xs font-medium">
                  Instance class
                  <Input
                    className="mt-1.5"
                    required
                    value={customConfiguration.instance_class}
                    onChange={(event) =>
                      setCustomConfiguration((current) => ({
                        ...current,
                        instance_class: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="block text-xs font-medium">
                  Storage (GB)
                  <Input
                    className="mt-1.5"
                    type="number"
                    min={1}
                    required
                    value={customConfiguration.storage_gb}
                    onChange={(event) =>
                      setCustomConfiguration((current) => ({
                        ...current,
                        storage_gb: Number(event.target.value),
                      }))
                    }
                  />
                </label>
              </div>

              <div className="rounded-xl border border-info/25 bg-info/5 p-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Request preview:</span> checkout-api
                using nginx:latest with a managed RDS database in {customConfiguration.region}.
              </div>

              <Button
                className="w-full gap-1.5"
                disabled={usingWorkflowId === selectedCustom.workflow.id}
              >
                <Play className="size-3.5" />
                {usingWorkflowId === selectedCustom.workflow.id
                  ? "Starting workflow..."
                  : "Confirm and start workflow"}
              </Button>
            </form>
          </div>
        </div>
      ) : null}

      <Dialog
        open={Boolean(workflowToDelete)}
        onOpenChange={(open) => !open && setWorkflowToDelete(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete workflow?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{workflowToDelete?.workflow.name}</strong> from Your
              workflows and deletes its completed run history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button
              variant="outline"
              disabled={deletingWorkflow}
              onClick={() => setWorkflowToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletingWorkflow}
              onClick={() => void deleteCustomWorkflow()}
            >
              {deletingWorkflow ? "Deleting..." : "Delete workflow"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
