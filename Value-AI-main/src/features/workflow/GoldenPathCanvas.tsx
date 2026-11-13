import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  ArrowLeft,
  BookOpenCheck,
  Copy,
  GitPullRequestArrow,
  Lock,
  Plus,
  Play,
  Radio,
  Save,
  Send,
  Settings2,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import {
  type GoldenPath,
  type GoldenPathNode,
  platformApi,
  type PlatformWorkflow,
} from "@/lib/platform-api";
import { cn } from "@/lib/utils";
import { ProviderIcon } from "./ProviderIcon";

type CanvasNodeData = {
  definition: GoldenPathNode;
  locked: boolean;
  onDelete: (key: string) => void;
  onRename: (key: string) => void;
  onSelect: (key: string) => void;
};

type CanvasNode = Node<CanvasNodeData, "goldenPathNode">;
type CanvasEdge = Edge;

const nodeTypes = { goldenPathNode: GoldenPathNodeCard };

function executorTone(executor: string) {
  if (executor === "agent") return "border-info/30 bg-info/10 text-info";
  if (executor === "approval") return "border-warning/35 bg-warning/10 text-warning";
  if (executor === "catalog") return "border-success/30 bg-success/10 text-success";
  return "border-border bg-surface-raised text-muted-foreground";
}

function executorLabel(node: GoldenPathNode) {
  if (node.agent) return node.agent;
  return (
    {
      demo: "platform",
      approval: "approval",
      catalog: "catalog",
      agent: "agent",
    }[node.executor] ?? node.executor
  );
}

function providerLabel(node: GoldenPathNode) {
  return {
    valueai: "Orchestra",
    bitbucket: "Bitbucket",
    aws: "AWS",
    openshift: "OpenShift",
    catalog: "Software catalog",
    valueops: "ValueOps",
  }[node.provider ?? "valueai"];
}

function NodeIcon({ node }: { node: GoldenPathNode }) {
  if (node.kind === "trigger") return <Radio className="size-5 text-primary" />;
  if (node.kind === "approval") return <ShieldCheck className="size-5 text-warning" />;
  if (node.kind === "policy") return <BookOpenCheck className="size-5 text-success" />;
  if (node.kind === "catalog") return <GitPullRequestArrow className="size-5 text-success" />;
  return (
    <ProviderIcon
      icon={node.provider ?? "valueai"}
      label={providerLabel(node)}
      className="size-5 object-contain"
    />
  );
}

function GoldenPathNodeCard({ data }: NodeProps<CanvasNode>) {
  const node = data.definition;
  return (
    <div
      className={cn(
        "group relative w-60 rounded-2xl border border-white/70 bg-white/55 p-4 shadow-[inset_0_1px_0_white,0_14px_35px_rgba(30,41,59,.10)] backdrop-blur-xl",
        !data.locked && "cursor-grab active:cursor-grabbing",
      )}
      onDoubleClick={() => data.onRename(node.key)}
      onClick={() => data.onSelect(node.key)}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/70 bg-white/55 shadow-sm">
          <NodeIcon node={node} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-foreground">{node.label}</span>
          <span className="mono mt-1 block truncate text-[9px] uppercase text-primary">
            {node.kind ?? "action"} · {providerLabel(node)}
          </span>
        </span>
        {!data.locked ? (
          <button
            type="button"
            className="nodrag nopan grid size-7 place-items-center rounded-full border border-white/70 bg-white/60 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
            aria-label={`Delete ${node.label}`}
            onClick={(event) => {
              event.stopPropagation();
              data.onDelete(node.key);
            }}
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : null}
      </div>
      <p className="mt-3 line-clamp-2 min-h-8 text-[10px] leading-4 text-muted-foreground">
        {node.description ?? expectedOutput(node)}
      </p>
      <div className="mt-3 flex items-center justify-between border-t border-white/60 pt-2">
        <span
          className={cn(
            "mono rounded-full border px-2 py-1 text-[8px] uppercase",
            executorTone(node.executor),
          )}
        >
          {executorLabel(node)}
        </span>
        <span className="mono max-w-28 truncate text-[8px] text-muted-foreground">
          {node.action ?? (node.depends_on.length ? "platform step" : "entry trigger")}
        </span>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
    </div>
  );
}

function transitionLabel(node: GoldenPathNode) {
  if (node.kind === "approval") return "policy + exact plan";
  if (node.kind === "policy") return "generated evidence";
  if (node.kind === "monitor") return "deployment reference";
  if (node.action?.startsWith("plan_")) return "provider metadata";
  if (node.action?.startsWith("apply_") || node.action?.startsWith("prepare_"))
    return "approved digest";
  if (node.action === "inspect_repository") return "validated request";
  if (node.action === "register_component") return "ownership evidence";
  return "verified output";
}

function nodeLevels(definitions: GoldenPathNode[]) {
  const byKey = new Map(definitions.map((node) => [node.key, node]));
  const memo = new Map<string, number>();
  const levelFor = (key: string, visiting = new Set<string>()): number => {
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    if (visiting.has(key)) return 0;
    const node = byKey.get(key);
    if (!node?.depends_on.length) return 0;
    const nextVisiting = new Set(visiting).add(key);
    const level =
      Math.max(...node.depends_on.map((dependency) => levelFor(dependency, nextVisiting))) + 1;
    memo.set(key, level);
    return level;
  };
  return new Map(definitions.map((node) => [node.key, levelFor(node.key)]));
}

function canvasGraph(
  definitions: GoldenPathNode[],
  locked: boolean,
  onDelete: (key: string) => void,
  onRename: (key: string) => void,
  onSelect: (key: string) => void,
) {
  const levels = nodeLevels(definitions);
  const counts = new Map<number, number>();
  const nodes: CanvasNode[] = definitions.map((definition) => {
    const level = levels.get(definition.key) ?? 0;
    const index = counts.get(level) ?? 0;
    counts.set(level, index + 1);
    return {
      id: definition.key,
      type: "goldenPathNode",
      position: definition.position ?? { x: level * 340, y: index * 170 },
      data: { definition, locked, onDelete, onRename, onSelect },
    };
  });
  const edges: CanvasEdge[] = definitions.flatMap((node) =>
    node.depends_on.map((dependency) => ({
      id: `${dependency}-${node.key}`,
      source: dependency,
      target: node.key,
      type: "smoothstep",
      label: transitionLabel(node),
      labelStyle: { fill: "#64748b", fontSize: 9, fontFamily: "monospace" },
      labelBgStyle: { fill: "rgba(255,255,255,.8)" },
      labelBgPadding: [5, 3] as [number, number],
      labelBgBorderRadius: 6,
      markerEnd: { type: MarkerType.ArrowClosed, color: "#5b8db8", width: 16, height: 16 },
      style: { stroke: "#5b8db8", strokeWidth: 1.8 },
    })),
  );
  return { nodes, edges };
}

function expectedOutput(node: GoldenPathNode) {
  const outputs: Record<string, string> = {
    inspect_repository: "Repository identity, branch, ownership, and metadata evidence",
    plan_container_delivery: "Exact file operations, image target, manifest, and plan digest",
    prepare_container_pull_request: "Branch, commit hash, pull-request ID and URL",
    wait_for_pipeline: "Pipeline build number, final status, commit, and URL",
    apply_delivery_resources: "Applied Deployment, Service, Route, namespace, and resource links",
    plan_managed_database: "Validated CloudFormation template, resource inventory, and plan digest",
    apply_managed_database: "CloudFormation stack ID and submission status",
    get_managed_database_status: "Terminal stack status, resources, and failure reason",
    plan_two_tier_stack: "Validated VPC, EC2, RDS, S3 and IAM CloudFormation plan",
    apply_two_tier_stack: "CloudFormation stack ID and submission status",
    get_two_tier_stack_status: "Terminal two-tier stack status and provisioned resources",
  };
  return outputs[node.action ?? ""] ?? "Persisted step output and execution evidence";
}

function NodeConfigurationDrawer({
  node,
  locked,
  inputSchema,
  onClose,
  onUpdate,
}: {
  node: GoldenPathNode;
  locked: boolean;
  inputSchema?: GoldenPath["input_schema"];
  onClose: () => void;
  onUpdate: (patch: Partial<GoldenPathNode>) => void;
}) {
  const [parameters, setParameters] = useState(() =>
    JSON.stringify(node.parameters ?? {}, null, 2),
  );
  const runtimeInputs = inputSchema
    ? Object.entries(inputSchema.properties).filter(
        ([key]) => !node.input_keys?.length || node.input_keys.includes(key),
      )
    : [];
  useEffect(() => setParameters(JSON.stringify(node.parameters ?? {}, null, 2)), [node]);
  return (
    <aside className="fixed bottom-6 right-6 top-24 z-[200] w-[380px] max-w-[calc(100%-3rem)] overflow-y-auto rounded-3xl border border-white/70 bg-white/75 p-5 shadow-[0_20px_60px_rgba(30,41,59,.16)] backdrop-blur-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Settings2 className="size-4 text-primary" />
            <h2 className="text-sm font-semibold">Node configuration</h2>
          </div>
          <p className="mono mt-1 text-[9px] text-muted-foreground">{node.key}</p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Close node configuration" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      <div className="mt-5 space-y-4">
        <div className="rounded-xl border border-info/20 bg-info/5 p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-white/60 shadow-sm">
              <NodeIcon node={node} />
            </span>
            <div>
              <p className="text-xs font-semibold">{providerLabel(node)}</p>
              <p className="mono text-[9px] uppercase text-muted-foreground">
                {node.kind ?? "action"} · {executorLabel(node)}
              </p>
            </div>
          </div>
          <p className="mt-3 text-[10px] leading-4 text-muted-foreground">
            {node.description ?? expectedOutput(node)}
          </p>
        </div>
        <label className="block text-xs font-medium">
          Display name
          <Input
            className="mt-1.5 bg-white/55"
            disabled={locked}
            value={node.label}
            onChange={(event) => onUpdate({ label: event.target.value })}
          />
        </label>
        <label className="block text-xs font-medium">
          Executor
          <select
            className="mt-1.5 h-9 w-full rounded-md border border-input bg-white/55 px-3 text-sm"
            disabled={locked}
            value={node.executor}
            onChange={(event) => onUpdate({ executor: event.target.value })}
          >
            <option value="demo">Platform step</option>
            <option value="agent">Agent</option>
            <option value="approval">Human approval</option>
            <option value="catalog">Software catalog</option>
          </select>
        </label>
        {node.executor === "agent" ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium">
              Agent
              <Input
                className="mt-1.5 bg-white/55"
                disabled={locked}
                value={node.agent ?? ""}
                onChange={(event) => onUpdate({ agent: event.target.value })}
              />
            </label>
            <label className="block text-xs font-medium">
              MCP action
              <Input
                className="mt-1.5 bg-white/55"
                disabled={locked}
                value={node.action ?? ""}
                onChange={(event) => onUpdate({ action: event.target.value })}
              />
            </label>
          </div>
        ) : null}

        <div className="rounded-xl border border-border bg-muted/35 p-3">
          <p className="flex items-center gap-2 text-xs font-semibold">
            <Wrench className="size-3.5 text-primary" /> Expected output
          </p>
          <p className="mt-2 text-[10px] leading-4 text-muted-foreground">{expectedOutput(node)}</p>
        </div>

        <div>
          <p className="text-xs font-semibold">Runtime inputs</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {inputSchema ? (
              runtimeInputs.map(([key, property]) => (
                <span
                  key={key}
                  className="mono rounded-full border border-border bg-white/55 px-2 py-1 text-[9px]"
                >
                  {key}: {property.type}
                </span>
              ))
            ) : (
              <span className="text-[10px] text-muted-foreground">
                Inherited from the duplicated path
              </span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold">Produces for the next node</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(node.output_keys?.length ? node.output_keys : [expectedOutput(node)]).map(
              (output) => (
                <span
                  key={output}
                  className="mono rounded-full border border-success/25 bg-success/5 px-2 py-1 text-[9px] text-success"
                >
                  {output}
                </span>
              ),
            )}
          </div>
        </div>

        <label className="block text-xs font-medium">
          Node-specific parameters (JSON)
          <textarea
            className="mono mt-1.5 min-h-28 w-full rounded-xl border border-input bg-white/55 p-3 text-[10px]"
            disabled={locked}
            value={parameters}
            onChange={(event) => setParameters(event.target.value)}
            onBlur={() => {
              if (locked) return;
              try {
                onUpdate({ parameters: JSON.parse(parameters) as Record<string, unknown> });
              } catch {
                toast.error("Node parameters must be valid JSON");
              }
            }}
          />
        </label>

        <div>
          <p className="text-xs font-semibold">Depends on</p>
          <p className="mono mt-1 text-[10px] text-muted-foreground">
            {node.depends_on.length ? node.depends_on.join(" → ") : "Entry node"}
          </p>
        </div>
        {locked ? (
          <div className="flex gap-2 rounded-xl border border-info/25 bg-info/5 p-3 text-[10px] leading-4 text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-info" />
            This is a canonical golden-path node. Duplicate the workflow to edit its configuration.
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function GoldenPathWorkspace({
  goldenPathSlug,
  workflowId,
}: {
  goldenPathSlug?: string;
  workflowId?: string;
}) {
  const { data: user } = useAuthenticatedUser();
  const canDuplicate = hasPermission(user, "workflow:duplicate");
  const publishedReadOnly = Boolean(workflowId) && !hasPermission(user, "workflow:saved:view");
  const locked = Boolean(goldenPathSlug) || publishedReadOnly;
  const [goldenPath, setGoldenPath] = useState<GoldenPath | null>(null);
  const [workflow, setWorkflow] = useState<PlatformWorkflow | null>(null);
  const [workflowName, setWorkflowName] = useState("Workflow");
  const [summary, setSummary] = useState("");
  const [sourceMetadata, setSourceMetadata] = useState<
    Pick<GoldenPath["workflow_definition"], "source_golden_path" | "source_golden_path_version">
  >({});
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CanvasEdge>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);

  const deleteNode = useCallback(
    (key: string) => {
      setNodes((current) => current.filter((node) => node.id !== key));
      setEdges((current) => current.filter((edge) => edge.source !== key && edge.target !== key));
    },
    [setEdges, setNodes],
  );

  const renameNode = useCallback(
    (key: string) => {
      if (locked) return;
      setNodes((current) =>
        current.map((node) => {
          if (node.id !== key) return node;
          const label = window.prompt("Rename workflow step", node.data.definition.label)?.trim();
          return label
            ? { ...node, data: { ...node.data, definition: { ...node.data.definition, label } } }
            : node;
        }),
      );
    },
    [locked, setNodes],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const load = goldenPathSlug
      ? platformApi.getGoldenPath(goldenPathSlug).then((path) => ({
          name: path.name,
          summary: path.workflow_definition.summary,
          definitions: path.workflow_definition.nodes,
          path,
          workflow: null,
          source: {},
        }))
      : publishedReadOnly
        ? Promise.all([
            platformApi.getWorkflow(workflowId!),
            platformApi.listWorkflowVersions(workflowId!),
          ]).then(([publishedWorkflow, versions]) => {
            const publishedVersion = versions[0];
            if (!publishedVersion) throw new Error("No published version is available.");
            return {
              name: publishedWorkflow.name,
              summary: publishedVersion.definition.summary,
              definitions: publishedVersion.definition.nodes,
              path: null,
              workflow: publishedWorkflow,
              source: {
                ...(publishedVersion.definition.source_golden_path
                  ? { source_golden_path: publishedVersion.definition.source_golden_path }
                  : {}),
                ...(publishedVersion.definition.source_golden_path_version
                  ? {
                      source_golden_path_version:
                        publishedVersion.definition.source_golden_path_version,
                    }
                  : {}),
              },
            };
          })
        : platformApi.getWorkflowDraft(workflowId!).then((draft) => ({
            name: draft.workflow.name,
            summary: draft.definition.summary,
            definitions: draft.definition.nodes,
            path: null,
            workflow: draft.workflow,
            source: {
              ...(draft.definition.source_golden_path
                ? { source_golden_path: draft.definition.source_golden_path }
                : {}),
              ...(draft.definition.source_golden_path_version
                ? { source_golden_path_version: draft.definition.source_golden_path_version }
                : {}),
            },
          }));
    void load
      .then((result) => {
        if (!active) return;
        setGoldenPath(result.path);
        setWorkflow(result.workflow);
        setWorkflowName(result.name);
        setSummary(result.summary);
        setSourceMetadata(result.source);
        const graph = canvasGraph(
          result.definitions,
          locked,
          deleteNode,
          renameNode,
          setSelectedNodeKey,
        );
        setNodes(graph.nodes);
        setEdges(graph.edges);
      })
      .catch((loadError: unknown) => {
        if (active)
          setError(loadError instanceof Error ? loadError.message : "Unable to load workflow.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    deleteNode,
    goldenPathSlug,
    locked,
    publishedReadOnly,
    renameNode,
    setEdges,
    setNodes,
    workflowId,
  ]);

  const definition = useMemo<GoldenPath["workflow_definition"]>(() => {
    const incoming = new Map(nodes.map((node) => [node.id, [] as string[]]));
    for (const edge of edges) incoming.get(edge.target)?.push(edge.source);
    return {
      summary,
      ...sourceMetadata,
      nodes: nodes.map((node) => ({
        ...node.data.definition,
        depends_on: incoming.get(node.id) ?? [],
        position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
      })),
    };
  }, [edges, nodes, sourceMetadata, summary]);

  const duplicate = async () => {
    if (!goldenPath) return;
    const name = window.prompt("Name your editable workflow", `${goldenPath.name} copy`)?.trim();
    if (!name) return;
    setDuplicating(true);
    try {
      const draft = await platformApi.duplicateGoldenPath(goldenPath.slug, name);
      toast.success("Editable workflow created", {
        description: "The canonical golden path remains locked and unchanged.",
      });
      window.location.assign(`/workflows/custom/${draft.workflow.id}`);
    } catch (duplicateError) {
      toast.error("Unable to duplicate golden path", {
        description: duplicateError instanceof Error ? duplicateError.message : "Unknown error",
      });
    } finally {
      setDuplicating(false);
    }
  };

  const save = async () => {
    if (!workflow || !nodes.length) return;
    setSaving(true);
    try {
      const saved = await platformApi.updateWorkflowDraft(
        workflow.id,
        workflowName,
        summary,
        definition,
      );
      setWorkflow(saved.workflow);
      toast.success("Workflow saved", { description: "Changes are visible in My Workflows." });
    } catch (saveError) {
      toast.error("Unable to save workflow", {
        description: saveError instanceof Error ? saveError.message : "Unknown error",
      });
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!workflow) return;
    setSaving(true);
    try {
      await platformApi.updateWorkflowDraft(workflow.id, workflowName, summary, definition);
      const result = await platformApi.publish(workflow.id);
      toast.success(
        result.status === "published" ? "Custom workflow published" : "Publish request submitted",
        {
          description:
            result.status === "published"
              ? "It is now available under Published Workflows."
              : "An administrator can review the request from Approvals.",
        },
      );
    } catch (publishError) {
      toast.error("Unable to publish workflow", {
        description: publishError instanceof Error ? publishError.message : "Unknown error",
      });
    } finally {
      setSaving(false);
    }
  };

  const run = async () => {
    if (!workflow) return;
    setSaving(true);
    try {
      const saved = await platformApi.updateWorkflowDraft(
        workflow.id,
        workflowName,
        summary,
        definition,
      );
      setWorkflow(saved.workflow);
      const submitted = await platformApi.startRun(workflow.id, {}, { useDraft: true });
      window.location.assign(`/workflows/runs?runId=${encodeURIComponent(submitted.id)}`);
    } catch (runError) {
      toast.error("Unable to run workflow", {
        description: runError instanceof Error ? runError.message : "Unknown error",
      });
    } finally {
      setSaving(false);
    }
  };

  const addStep = () => {
    const key = `custom-step-${Date.now()}`;
    const definition: GoldenPathNode = {
      key,
      label: "New workflow step",
      executor: "demo",
      depends_on: [],
    };
    setNodes((current) => [
      ...current,
      {
        id: key,
        type: "goldenPathNode",
        position: { x: 120 + current.length * 40, y: 120 + current.length * 30 },
        data: {
          definition,
          locked: false,
          onDelete: deleteNode,
          onRename: renameNode,
          onSelect: setSelectedNodeKey,
        },
      },
    ]);
  };

  const connect = useCallback(
    (connection: Connection) => {
      if (
        locked ||
        !connection.source ||
        !connection.target ||
        connection.source === connection.target
      )
        return;
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            id: `${connection.source}-${connection.target}`,
            type: "smoothstep",
            markerEnd: { type: MarkerType.ArrowClosed, color: "#5b8db8", width: 16, height: 16 },
            style: { stroke: "#5b8db8", strokeWidth: 1.8 },
          },
          current,
        ),
      );
    },
    [locked, setEdges],
  );
  const selectedNode = nodes.find((node) => node.id === selectedNodeKey);

  return (
    <AppShell
      title={workflowName}
      breadcrumb={["orchestrate", locked ? "golden paths" : "custom workflows", workflowName]}
      hideFooter
      mainClassName="!p-3"
      actions={
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="ghost" className="gap-1.5">
            <a href="/workflows/templates">
              <ArrowLeft className="size-3.5" /> Golden paths
            </a>
          </Button>
          {locked ? (
            <>
              <Pill variant="info">
                <Lock className="mr-1 size-3" /> {goldenPathSlug ? "Locked" : "Published"}
              </Pill>
              {canDuplicate ? (
                <Button
                  size="sm"
                  className="gap-1.5"
                  disabled={duplicating}
                  onClick={() => void duplicate()}
                >
                  <Copy className="size-3.5" /> {duplicating ? "Duplicating…" : "Duplicate"}
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={addStep}>
                <Plus className="size-3.5" /> Add step
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={saving}
                onClick={() => void save()}
              >
                <Save className="size-3.5" /> Save
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={saving}
                onClick={() => void publish()}
              >
                <Send className="size-3.5" /> Publish
              </Button>
              <Button size="sm" className="gap-1.5" disabled={saving} onClick={() => void run()}>
                <Play className="size-3.5" /> Run
              </Button>
            </>
          )}
        </div>
      }
    >
      <section className="relative h-[calc(100vh-7rem)] overflow-hidden rounded-3xl border border-white/60 bg-white/22 shadow-[inset_0_1px_0_white,0_18px_55px_rgba(30,41,59,.08)] backdrop-blur-xl">
        <div className="pointer-events-none absolute left-5 top-5 z-10 max-w-lg rounded-2xl border border-white/70 bg-white/55 p-4 shadow-sm backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <Pill variant={locked ? "info" : "success"}>
              {locked ? "Golden path" : "Custom draft"}
            </Pill>
            {goldenPath ? (
              <span className="mono text-[10px] text-muted-foreground">v{goldenPath.version}</span>
            ) : null}
          </div>
          {goldenPathSlug ? (
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {summary} This canonical definition is view-only. Duplicate it to create an editable
              copy.
            </p>
          ) : locked ? (
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{summary}</p>
          ) : (
            <div className="mt-2">
              <Input
                value={workflowName}
                onChange={(event) => setWorkflowName(event.target.value)}
                aria-label="Workflow name"
                className="h-8 bg-white/50 text-sm font-semibold"
              />
              <p className="mt-2 text-[10px] text-muted-foreground">
                Drag, connect, rename, add, or remove steps. Double-click a node to rename it.
              </p>
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid h-full place-items-center text-sm text-muted-foreground">
            Loading workflow…
          </div>
        ) : error ? (
          <div className="grid h-full place-items-center p-8 text-center text-sm text-destructive">
            {error}
          </div>
        ) : (
          <ReactFlow<CanvasNode, CanvasEdge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={connect}
            onNodesDelete={(deleted) => {
              if (locked) return;
              const deletedIds = new Set(deleted.map((node) => node.id));
              setEdges((current) =>
                current.filter(
                  (edge) => !deletedIds.has(edge.source) && !deletedIds.has(edge.target),
                ),
              );
            }}
            nodesDraggable={!locked}
            nodesConnectable={!locked}
            edgesReconnectable={!locked}
            elementsSelectable={!locked}
            deleteKeyCode={locked ? null : ["Backspace", "Delete"]}
            panOnDrag
            fitView
            fitViewOptions={{ padding: 0.25 }}
            colorMode="light"
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#9db1c1" />
            <Controls showInteractive={!locked} />
          </ReactFlow>
        )}
      </section>
      {selectedNodeKey && selectedNode ? (
        <NodeConfigurationDrawer
          node={selectedNode.data.definition}
          locked={locked}
          {...(goldenPath ? { inputSchema: goldenPath.input_schema } : {})}
          onClose={() => setSelectedNodeKey(null)}
          onUpdate={(nodePatch) =>
            setNodes((current) =>
              current.map((node) =>
                node.id === selectedNodeKey
                  ? {
                      ...node,
                      data: {
                        ...node.data,
                        definition: { ...node.data.definition, ...nodePatch },
                      },
                    }
                  : node,
              ),
            )
          }
        />
      ) : null}
    </AppShell>
  );
}

export function GoldenPathCanvas(props: { goldenPathSlug?: string; workflowId?: string }) {
  return (
    <ReactFlowProvider>
      <GoldenPathWorkspace {...props} />
    </ReactFlowProvider>
  );
}
