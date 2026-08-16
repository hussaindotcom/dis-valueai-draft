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
import { ArrowLeft, Copy, Lock, Plus, Save, Send, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type GoldenPath,
  type GoldenPathNode,
  platformApi,
  type PlatformWorkflow,
} from "@/lib/platform-api";
import { cn } from "@/lib/utils";

type CanvasNodeData = {
  definition: GoldenPathNode;
  locked: boolean;
  onDelete: (key: string) => void;
  onRename: (key: string) => void;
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

function GoldenPathNodeCard({ data }: NodeProps<CanvasNode>) {
  const node = data.definition;
  return (
    <div
      className={cn(
        "group relative w-64 rounded-2xl border border-white/70 bg-white/55 p-4 shadow-[inset_0_1px_0_white,0_14px_35px_rgba(30,41,59,.10)] backdrop-blur-xl",
        !data.locked && "cursor-grab active:cursor-grabbing",
      )}
      onDoubleClick={() => data.onRename(node.key)}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "mono rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em]",
            executorTone(node.executor),
          )}
        >
          {node.agent ?? node.executor}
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
      <p className="mt-3 text-sm font-semibold text-foreground">{node.label}</p>
      <p className="mono mt-1 text-[9px] text-muted-foreground">{node.action ?? node.key}</p>
      {node.depends_on.length ? (
        <p className="mt-3 border-t border-white/60 pt-2 text-[10px] text-muted-foreground">
          After {node.depends_on.join(", ")}
        </p>
      ) : (
        <p className="mt-3 border-t border-white/60 pt-2 text-[10px] text-muted-foreground">
          Entry step
        </p>
      )}
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
    </div>
  );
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
      data: { definition, locked, onDelete, onRename },
    };
  });
  const edges: CanvasEdge[] = definitions.flatMap((node) =>
    node.depends_on.map((dependency) => ({
      id: `${dependency}-${node.key}`,
      source: dependency,
      target: node.key,
      type: "smoothstep",
      markerEnd: { type: MarkerType.ArrowClosed, color: "#5b8db8", width: 16, height: 16 },
      style: { stroke: "#5b8db8", strokeWidth: 1.8 },
    })),
  );
  return { nodes, edges };
}

function GoldenPathWorkspace({
  goldenPathSlug,
  workflowId,
}: {
  goldenPathSlug?: string;
  workflowId?: string;
}) {
  const locked = Boolean(goldenPathSlug);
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
      : platformApi.getWorkflowDraft(workflowId!).then((draft) => ({
          name: draft.workflow.name,
          summary: draft.definition.summary,
          definitions: draft.definition.nodes,
          path: null,
          workflow: draft.workflow,
          source: {
            source_golden_path: draft.definition.source_golden_path,
            source_golden_path_version: draft.definition.source_golden_path_version,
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
        const graph = canvasGraph(result.definitions, locked, deleteNode, renameNode);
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
  }, [deleteNode, goldenPathSlug, locked, renameNode, setEdges, setNodes, workflowId]);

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
      const saved = await platformApi.updateWorkflowDraft(workflow.id, workflowName, definition);
      setWorkflow(saved.workflow);
      toast.success("Workflow draft saved", { description: "Changes are persisted by Value AI." });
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
      await platformApi.updateWorkflowDraft(workflow.id, workflowName, definition);
      await platformApi.publish(workflow.id);
      toast.success("Custom workflow published", {
        description: "It is now versioned independently from the golden path.",
      });
    } catch (publishError) {
      toast.error("Unable to publish workflow", {
        description: publishError instanceof Error ? publishError.message : "Unknown error",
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
        data: { definition, locked: false, onDelete: deleteNode, onRename: renameNode },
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
                <Lock className="mr-1 size-3" /> Locked
              </Pill>
              <Button
                size="sm"
                className="gap-1.5"
                disabled={duplicating}
                onClick={() => void duplicate()}
              >
                <Copy className="size-3.5" /> {duplicating ? "Duplicating…" : "Duplicate"}
              </Button>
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
                className="gap-1.5"
                disabled={saving}
                onClick={() => void publish()}
              >
                <Send className="size-3.5" /> Publish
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
          {locked ? (
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {summary} This canonical definition is view-only. Duplicate it to create an editable
              copy.
            </p>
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
