import {
  addEdge,
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from "@xyflow/react";
import { LocateFixed, Minus, MousePointer2, PanelRightOpen, Plus } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Button } from "@/components/ui/button";
import { AddNodePanel } from "./AddNodePanel";
import { createConfiguredNodeData, createUnconfiguredNodeData, findProvider } from "./catalog";
import { defaultConfiguration } from "./parameter-utils";
import { ProviderConfigurationPanel } from "./ProviderConfigurationPanel";
import type {
  DraftConfiguration,
  ProviderNodeDefinition,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeConfiguration,
} from "./types";
import { WorkflowHeader } from "./WorkflowHeader";
import { WorkflowNodeActionsContext } from "./workflow-node-context";
import { WorkflowNodeCard } from "./WorkflowNodeCard";
import { workflowService } from "./workflow-service";
import { serializeWorkflow, validateWorkflow } from "./workflow-utils";

const workflowId = "my-workflow";
const nodeTypes = { configuredWorkflowNode: WorkflowNodeCard };
const horizontalSpacing = 360;

function CanvasControls() {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const controlClass =
    "grid size-8 place-items-center border-r border-border text-muted-foreground last:border-r-0 hover:bg-accent hover:text-foreground";
  return (
    <div className="absolute bottom-4 left-4 z-10 flex overflow-hidden rounded border border-border bg-surface shadow-sm">
      <button
        type="button"
        onClick={() => void fitView({ padding: 0.2 })}
        className={controlClass}
        aria-label="Fit view"
      >
        <LocateFixed className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => void zoomOut()}
        className={controlClass}
        aria-label="Zoom out"
      >
        <Minus className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => void zoomIn()}
        className={controlClass}
        aria-label="Zoom in"
      >
        <Plus className="size-3.5" />
      </button>
      <button
        type="button"
        className={`${controlClass} bg-accent text-foreground`}
        aria-label="Select"
      >
        <MousePointer2 className="size-3.5" />
      </button>
    </div>
  );
}

function edgeDefinition(source: string, target: string): WorkflowEdge {
  return {
    id: `edge-${source}-to-${target}-${Date.now()}`,
    source,
    target,
    sourceHandle: "output",
    targetHandle: "input",
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, color: "#6f99c5", width: 16, height: 16 },
    style: { stroke: "#6f99c5", strokeWidth: 1.5 },
  };
}

function WorkflowWorkspace() {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const [workflowName, setWorkflowName] = useState("My workflow");
  const [version] = useState("1.0.0");
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draftConfiguration, setDraftConfiguration] = useState<DraftConfiguration | null>(null);
  const [pendingConnectionSourceId, setPendingConnectionSourceId] = useState<string | null>(null);
  const nodeSequence = useRef(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow<WorkflowNode, WorkflowEdge>();

  const definition = useCallback(
    (): WorkflowDefinition => ({
      id: workflowId,
      name: workflowName,
      version,
      nodes,
      edges,
      hasUnsavedDraft: draftConfiguration !== null,
    }),
    [draftConfiguration, edges, nodes, version, workflowName],
  );

  const resetDraft = useCallback((keepConnection = false) => {
    setDraftConfiguration(null);
    setSelectedNodeId(null);
    if (!keepConnection) setPendingConnectionSourceId(null);
  }, []);

  const closePanel = useCallback(() => {
    resetDraft();
    setPanelOpen(false);
  }, [resetDraft]);

  const editNode = useCallback(
    (nodeId: string) => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node || !findProvider(node.data.providerId)) return;
      setSelectedNodeId(nodeId);
      setPendingConnectionSourceId(null);
      setDraftConfiguration({
        mode: "edit",
        providerId: node.data.providerId,
        editingNodeId: nodeId,
        values: { ...node.data.config },
      });
      setPanelOpen(true);
    },
    [nodes],
  );

  const addNextNode = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId);
    setPendingConnectionSourceId(nodeId);
    setDraftConfiguration(null);
    setPanelOpen(true);
  }, []);

  const findOpenPosition = useCallback(
    (sourceId: string | null) => {
      const source = sourceId ? nodes.find((node) => node.id === sourceId) : undefined;
      if (source) {
        const candidate = { x: source.position.x + horizontalSpacing, y: source.position.y };
        while (
          nodes.some(
            (node) =>
              Math.abs(node.position.x - candidate.x) < 280 &&
              Math.abs(node.position.y - candidate.y) < 110,
          )
        ) {
          candidate.y += 120;
        }
        return candidate;
      }
      const rect = canvasRef.current?.getBoundingClientRect();
      const center = rect
        ? screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
        : { x: 320, y: 240 };
      return { x: center.x - 128, y: center.y - 55 };
    },
    [nodes, screenToFlowPosition],
  );

  const selectProvider = useCallback(
    (provider: ProviderNodeDefinition) => {
      const id = `node-${provider.id}-${String(++nodeSequence.current).padStart(3, "0")}`;
      const sourceId = pendingConnectionSourceId;
      const newNode: WorkflowNode = {
        id,
        type: "configuredWorkflowNode",
        position: findOpenPosition(sourceId),
        data: {
          ...createUnconfiguredNodeData(provider),
          config: defaultConfiguration(provider),
        },
      };
      setNodes((current) => [...current, newNode]);
      if (sourceId && nodes.some((node) => node.id === sourceId)) {
        setEdges((current) => addEdge(edgeDefinition(sourceId, id), current));
      }
      setDraftConfiguration(null);
      setPendingConnectionSourceId(null);
      setSelectedNodeId(id);
      setPanelOpen(false);
      toast.success(`${provider.label} added`, {
        description: "Click the node when you are ready to configure its parameters.",
      });
    },
    [findOpenPosition, nodes, pendingConnectionSourceId, setEdges, setNodes],
  );

  const saveConfiguredNode = useCallback(
    (config: WorkflowNodeConfiguration) => {
      if (!draftConfiguration) return;
      const provider = findProvider(draftConfiguration.providerId);
      if (!provider) {
        toast.error("Provider definition could not be found.");
        return;
      }

      if (draftConfiguration.mode === "edit" && draftConfiguration.editingNodeId) {
        const editingNodeId = draftConfiguration.editingNodeId;
        setNodes((current) =>
          current.map((node) =>
            node.id === editingNodeId
              ? { ...node, data: createConfiguredNodeData(provider, config) }
              : node,
          ),
        );
        resetDraft();
        toast.success(`${provider.label} configuration updated`);
        return;
      }

      const id = `node-${provider.id}-${String(++nodeSequence.current).padStart(3, "0")}`;
      const sourceId = pendingConnectionSourceId;
      const newNode: WorkflowNode = {
        id,
        type: "configuredWorkflowNode",
        position: findOpenPosition(sourceId),
        data: createConfiguredNodeData(provider, config),
      };
      setNodes((current) => [...current, newNode]);
      if (sourceId && nodes.some((node) => node.id === sourceId)) {
        setEdges((current) => addEdge(edgeDefinition(sourceId, id), current));
      }
      resetDraft();
      setSelectedNodeId(id);
      toast.success(`${provider.label} added`, {
        description: sourceId
          ? "Node configured and connected to the workflow."
          : "Configured node added to the canvas.",
      });
    },
    [
      draftConfiguration,
      findOpenPosition,
      nodes,
      pendingConnectionSourceId,
      resetDraft,
      setEdges,
      setNodes,
    ],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      const node = nodes.find((item) => item.id === nodeId);
      if (!node || !window.confirm(`Delete ${node.data.providerLabel} and its connected edges?`))
        return;
      setNodes((current) => current.filter((item) => item.id !== nodeId));
      setEdges((current) =>
        current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
      );
      resetDraft();
      toast.success(`${node.data.providerLabel} deleted`);
    },
    [nodes, resetDraft, setEdges, setNodes],
  );

  const nodeActions = useMemo(
    () => ({ editNode, addNextNode, deleteNode }),
    [addNextNode, deleteNode, editNode],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) {
        toast.error("A node cannot connect to itself.");
        return;
      }
      const nodeIds = new Set(nodes.map((node) => node.id));
      if (!nodeIds.has(connection.source) || !nodeIds.has(connection.target)) {
        toast.error("Connection references an invalid node.");
        return;
      }
      const duplicate = edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.target === connection.target &&
          edge.sourceHandle === connection.sourceHandle &&
          edge.targetHandle === connection.targetHandle,
      );
      if (duplicate) {
        toast.error("This connection already exists.");
        return;
      }
      setEdges((current) =>
        addEdge(edgeDefinition(connection.source!, connection.target!), current),
      );
    },
    [edges, nodes, setEdges],
  );

  const validate = useCallback(() => {
    const result = validateWorkflow(definition());
    if (!result.valid) {
      const firstIssue = result.errors[0];
      toast.error("Workflow validation failed", {
        description: result.errors.map((issue) => issue.message).join(" "),
      });
      if (firstIssue?.nodeId) editNode(firstIssue.nodeId);
      return result;
    }
    toast.success("Workflow is valid", {
      description: result.warnings.length
        ? result.warnings.map((issue) => issue.message).join(" ")
        : `${nodes.length} nodes · ${edges.length} relationships`,
    });
    return result;
  }, [definition, edges.length, editNode, nodes.length]);

  const save = useCallback(async () => {
    const validation = validate();
    if (!validation.valid) return;
    try {
      const result = await workflowService.save(serializeWorkflow(definition()));
      toast.success("Workflow saved", {
        description:
          result.mode === "api"
            ? "Saved to the workflow API."
            : "Saved locally until a workflow API is configured.",
      });
    } catch (error) {
      toast.error("Unable to save workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, validate]);

  const publish = useCallback(async () => {
    const validation = validate();
    if (!validation.valid) return;
    try {
      const payload = serializeWorkflow(definition());
      const result = await workflowService.publish(payload);
      toast.success(`${payload.workflow.name} v${payload.workflow.version} published`, {
        description:
          result.mode === "api"
            ? "Published through the workflow API."
            : "Published locally and added to Templates.",
      });
    } catch (error) {
      toast.error("Unable to publish workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, validate]);

  const rename = useCallback(() => {
    const nextName = window.prompt("Rename workflow", workflowName);
    if (nextName === null) return;
    const trimmedName = nextName.trim();
    if (!trimmedName) {
      toast.error("Workflow name cannot be empty.");
      return;
    }
    setWorkflowName(trimmedName);
    toast.success(`Workflow renamed to ${trimmedName}`);
  }, [workflowName]);

  const deleteWorkflow = useCallback(async () => {
    if (!window.confirm(`Delete ${workflowName} and all of its nodes?`)) return;
    try {
      await workflowService.delete(workflowId);
      setNodes([]);
      setEdges([]);
      setWorkflowName("My workflow");
      nodeSequence.current = 0;
      resetDraft();
      setPanelOpen(true);
      toast.success("Workflow deleted");
    } catch (error) {
      toast.error("Unable to delete workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [resetDraft, setEdges, setNodes, workflowName]);

  const run = useCallback(async () => {
    const validation = validate();
    if (!validation.valid) return;
    const payload = serializeWorkflow(definition());
    try {
      await workflowService.run(payload);
      toast.success("Workflow run submitted", {
        description: `${payload.workflow.nodes.length} nodes · ${payload.workflow.edges.length} relationships`,
      });
    } catch (error) {
      toast.error("Run not submitted", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, validate]);

  const activeProvider = draftConfiguration
    ? findProvider(draftConfiguration.providerId)
    : undefined;

  return (
    <AppShell
      title={workflowName}
      breadcrumb={["workflows", "canvas", workflowName]}
      customHeader={({ openCopilot }) => (
        <WorkflowHeader
          onSave={() => void save()}
          onValidate={() => void validate()}
          onRun={() => void run()}
          onCopilot={openCopilot}
          onPublish={() => void publish()}
          onDelete={() => void deleteWorkflow()}
          onRename={rename}
          workflowName={workflowName}
          version={version}
        />
      )}
      mainClassName="flex min-h-[620px] overflow-hidden bg-background p-0 md:p-0"
      hideFooter
    >
      <div className="flex min-h-0 min-w-0 flex-1">
        <section ref={canvasRef} className="relative min-w-0 flex-1 bg-background">
          <WorkflowNodeActionsContext.Provider value={nodeActions}>
            <ReactFlow<WorkflowNode, WorkflowEdge>
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => editNode(node.id)}
              onSelectionChange={({ nodes: selectedNodes }) =>
                setSelectedNodeId(selectedNodes[0]?.id ?? null)
              }
              onBeforeDelete={async ({ nodes: nodesToDelete }) =>
                nodesToDelete.length === 0 ||
                window.confirm("Delete the selected node and its connected edges?")
              }
              deleteKeyCode={["Backspace", "Delete"]}
              selectionMode={SelectionMode.Partial}
              panOnScroll
              fitView
              colorMode="light"
              defaultEdgeOptions={{
                type: "smoothstep",
                markerEnd: { type: MarkerType.ArrowClosed },
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#c7d0dc" />
            </ReactFlow>
          </WorkflowNodeActionsContext.Provider>

          {nodes.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                resetDraft();
                setPanelOpen(true);
              }}
              className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded border border-border bg-surface px-4 py-3 text-xs text-foreground/80 shadow-sm hover:border-primary/45 hover:bg-accent"
            >
              <span className="grid size-6 place-items-center rounded border border-primary/30 bg-primary/8 text-primary">
                <Plus className="size-3.5" />
              </span>
              Add first step...
            </button>
          ) : null}
          <CanvasControls />
          {!panelOpen ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                resetDraft();
                setPanelOpen(true);
              }}
              className="absolute right-4 top-4 z-10 gap-1.5 border-border bg-surface text-foreground/75 shadow-sm hover:bg-accent hover:text-foreground"
            >
              <PanelRightOpen className="size-3.5" /> Add Node
            </Button>
          ) : null}
        </section>

        {panelOpen && draftConfiguration && activeProvider ? (
          <ProviderConfigurationPanel
            key={`${draftConfiguration.mode}-${draftConfiguration.editingNodeId ?? activeProvider.id}`}
            provider={activeProvider}
            initialValues={draftConfiguration.values}
            editing={draftConfiguration.mode === "edit"}
            onBack={() => resetDraft(true)}
            onCancel={() => resetDraft()}
            onClose={closePanel}
            onSubmit={saveConfiguredNode}
            {...(draftConfiguration.mode === "edit" && draftConfiguration.editingNodeId
              ? { onDelete: () => deleteNode(draftConfiguration.editingNodeId!) }
              : {})}
          />
        ) : panelOpen ? (
          <AddNodePanel onSelectProvider={selectProvider} onClose={closePanel} />
        ) : null}
      </div>
    </AppShell>
  );
}

export function WorkflowCanvas() {
  return (
    <ReactFlowProvider>
      <WorkflowWorkspace />
    </ReactFlowProvider>
  );
}
