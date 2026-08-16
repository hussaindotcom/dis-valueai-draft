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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AddNodePanel } from "./AddNodePanel";
import { createConfiguredNodeData, createUnconfiguredNodeData, findProvider } from "./catalog";
import { defaultConfiguration } from "./parameter-utils";
import { ProviderConfigurationPanel } from "./ProviderConfigurationPanel";
import type {
  DraftConfiguration,
  ProviderNodeDefinition,
  SavedWorkflowRun,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeConfiguration,
  WorkflowPayload,
  WorkflowRunNodeStatus,
} from "./types";
import { WorkflowHeader } from "./WorkflowHeader";
import { WorkflowNodeActionsContext } from "./workflow-node-context";
import { WorkflowNodeCard } from "./WorkflowNodeCard";
import { workflowRunProgressEvent, workflowService } from "./workflow-service";
import { serializeWorkflow, validateWorkflow } from "./workflow-utils";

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
    className: "workflow-edge--pending",
    markerEnd: { type: MarkerType.ArrowClosed, color: "#d7a625", width: 16, height: 16 },
    style: { stroke: "#d7a625", strokeWidth: 2 },
  };
}

function hydrateWorkflow(payload: WorkflowPayload) {
  const nodes = payload.workflow.nodes.flatMap((savedNode) => {
    const provider = findProvider(savedNode.providerId);
    if (!provider) return [];
    const configuredData = createConfiguredNodeData(provider, savedNode.config);
    const data =
      savedNode.configurationStatus === "configured"
        ? configuredData
        : { ...configuredData, configurationStatus: "unconfigured" as const };
    return [
      {
        id: savedNode.id,
        type: "configuredWorkflowNode" as const,
        position: savedNode.position,
        data,
      } satisfies WorkflowNode,
    ];
  });
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = payload.workflow.edges.flatMap((savedEdge) => {
    if (!nodeIds.has(savedEdge.source) || !nodeIds.has(savedEdge.target)) return [];
    return [
      {
        ...edgeDefinition(savedEdge.source, savedEdge.target),
        ...savedEdge,
      } satisfies WorkflowEdge,
    ];
  });
  return { nodes, edges };
}

function WorkflowWorkspace({ workflowId, runId }: { workflowId?: string; runId?: string }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const [workflowName, setWorkflowName] = useState("My workflow");
  const [activeWorkflowId, setActiveWorkflowId] = useState(workflowId ?? "my-workflow");
  const [version] = useState("1.0.0");
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draftConfiguration, setDraftConfiguration] = useState<DraftConfiguration | null>(null);
  const [presentedDraft, setPresentedDraft] = useState<DraftConfiguration | null>(null);
  const [configurationVisible, setConfigurationVisible] = useState(false);
  const [nodePanelMounted, setNodePanelMounted] = useState(!workflowId && !runId);
  const [nodePanelVisible, setNodePanelVisible] = useState(!workflowId && !runId);
  const [pendingConnectionSourceId, setPendingConnectionSourceId] = useState<string | null>(null);
  const [glowTransferNodeIds, setGlowTransferNodeIds] = useState<Set<string>>(() => new Set());
  const [locked, setLocked] = useState(Boolean(workflowId || runId));
  const [runNodeStatuses, setRunNodeStatuses] = useState<
    Record<string, WorkflowRunNodeStatus> | undefined
  >();
  const [runInProgress, setRunInProgress] = useState(false);
  const nodeSequence = useRef(0);
  const glowTransferTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const workflowClipboardRef = useRef<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] } | null>(
    null,
  );
  const canvasRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow<WorkflowNode, WorkflowEdge>();

  useEffect(() => {
    const run = runId ? workflowService.getRun(runId) : null;
    const saved = !run && workflowId ? workflowService.getSaved(workflowId) : null;
    const payload = run?.payload ?? saved;
    if (!payload) return;
    const hydrated = hydrateWorkflow(payload);
    setNodes(hydrated.nodes);
    setEdges(hydrated.edges);
    setActiveWorkflowId(payload.workflow.id);
    setWorkflowName(payload.workflow.name);
    setRunNodeStatuses(run?.nodeStatuses);
    setLocked(true);
    setPanelOpen(false);
    nodeSequence.current = hydrated.nodes.length;
    requestAnimationFrame(() => void fitView({ padding: 0.2 }));
  }, [fitView, runId, setEdges, setNodes, workflowId]);

  useEffect(() => {
    const onProgress = (event: Event) => {
      const run = (event as CustomEvent<SavedWorkflowRun>).detail;
      if (run.workflowId !== activeWorkflowId) return;
      setRunNodeStatuses(run.nodeStatuses);
      setRunInProgress(run.status === "running");
      setLocked(true);
    };
    window.addEventListener(workflowRunProgressEvent, onProgress);
    return () => window.removeEventListener(workflowRunProgressEvent, onProgress);
  }, [activeWorkflowId]);

  const triggerGlowTransfer = useCallback((sourceId: string) => {
    const currentTimer = glowTransferTimers.current.get(sourceId);
    if (currentTimer) clearTimeout(currentTimer);

    // Remove and re-add on the next frame so reconnecting restarts the handoff animation.
    setGlowTransferNodeIds((current) => {
      const next = new Set(current);
      next.delete(sourceId);
      return next;
    });
    requestAnimationFrame(() => {
      setGlowTransferNodeIds((current) => new Set(current).add(sourceId));
    });

    const timer = setTimeout(() => {
      setGlowTransferNodeIds((current) => {
        const next = new Set(current);
        next.delete(sourceId);
        return next;
      });
      glowTransferTimers.current.delete(sourceId);
    }, 1550);
    glowTransferTimers.current.set(sourceId, timer);
  }, []);

  useEffect(
    () => () => {
      glowTransferTimers.current.forEach((timer) => clearTimeout(timer));
      glowTransferTimers.current.clear();
    },
    [],
  );

  useEffect(() => {
    let frame: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (draftConfiguration) {
      setPresentedDraft(draftConfiguration);
      frame = requestAnimationFrame(() => setConfigurationVisible(true));
    } else {
      setConfigurationVisible(false);
      timer = setTimeout(() => setPresentedDraft(null), 360);
    }
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [draftConfiguration]);

  useEffect(() => {
    const shouldShow = panelOpen && !draftConfiguration && !locked;
    let frame: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (shouldShow) {
      setNodePanelMounted(true);
      frame = requestAnimationFrame(() => setNodePanelVisible(true));
    } else {
      setNodePanelVisible(false);
      timer = setTimeout(() => setNodePanelMounted(false), 420);
    }
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [draftConfiguration, locked, panelOpen]);

  const definition = useCallback(
    (): WorkflowDefinition => ({
      id: activeWorkflowId,
      name: workflowName,
      version,
      nodes,
      edges,
      hasUnsavedDraft: draftConfiguration !== null,
    }),
    [activeWorkflowId, draftConfiguration, edges, nodes, version, workflowName],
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
      if (locked) return;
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
    [locked, nodes],
  );

  const addNextNode = useCallback(
    (nodeId: string) => {
      if (locked) return;
      setSelectedNodeId(nodeId);
      setPendingConnectionSourceId(nodeId);
      setDraftConfiguration(null);
      setPanelOpen(true);
    },
    [locked],
  );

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
      if (locked) return;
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
        triggerGlowTransfer(sourceId);
      }
      setDraftConfiguration(null);
      setPendingConnectionSourceId(null);
      setSelectedNodeId(id);
      setPanelOpen(false);
      toast.success(`${provider.label} added`, {
        description: "Click the node when you are ready to configure its parameters.",
      });
    },
    [
      findOpenPosition,
      locked,
      nodes,
      pendingConnectionSourceId,
      setEdges,
      setNodes,
      triggerGlowTransfer,
    ],
  );

  const saveConfiguredNode = useCallback(
    (config: WorkflowNodeConfiguration) => {
      if (locked) return;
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
        triggerGlowTransfer(sourceId);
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
      locked,
      nodes,
      pendingConnectionSourceId,
      resetDraft,
      setEdges,
      setNodes,
      triggerGlowTransfer,
    ],
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      if (locked) return;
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
    [locked, nodes, resetDraft, setEdges, setNodes],
  );

  const nodeActions = useMemo(
    () => ({ editNode, addNextNode, deleteNode }),
    [addNextNode, deleteNode, editNode],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (locked) return;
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
      triggerGlowTransfer(connection.source);
    },
    [edges, locked, nodes, setEdges, triggerGlowTransfer],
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
            ? "Saved to the workflow API and added to Templates."
            : "Saved locally and added to Templates by workflow plane.",
      });
    } catch (error) {
      toast.error("Unable to save workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, validate]);

  const exportWorkflow = useCallback(() => {
    const payload = serializeWorkflow(definition());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = workflowName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    link.href = url;
    link.download = `${safeName || "workflow"}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("Workflow JSON exported", {
      description: "The current canvas was downloaded without changing saved templates.",
    });
  }, [definition, workflowName]);

  const duplicateWorkflow = useCallback(() => {
    if (!nodes.length) {
      toast.error("Add at least one node before duplicating the workflow.");
      return;
    }
    workflowClipboardRef.current = {
      nodes: nodes.map((node) => ({
        ...node,
        data: { ...node.data, config: { ...node.data.config } },
      })),
      edges: edges.map((edge) => ({ ...edge })),
    };
    const clipboardPayload = {
      kind: "value-ai/workflow",
      payload: serializeWorkflow(definition()),
    };
    void navigator.clipboard?.writeText(JSON.stringify(clipboardPayload)).catch(() => undefined);
    requestAnimationFrame(() => canvasRef.current?.focus());
    toast.info("Workflow copied", {
      description: "Click the canvas and press Ctrl+V to paste a duplicate.",
    });
  }, [definition, edges, nodes]);

  const pasteDuplicatedWorkflow = useCallback(() => {
    if (locked) return;
    const copied = workflowClipboardRef.current;
    if (!copied?.nodes.length) return;

    const idMap = new Map<string, string>();
    const duplicatedNodes = copied.nodes.map((node) => {
      const id = `node-${node.data.providerId}-${String(++nodeSequence.current).padStart(3, "0")}`;
      idMap.set(node.id, id);
      const duplicatedData = { ...node.data, config: { ...node.data.config } };
      delete duplicatedData.isConnected;
      delete duplicatedData.hasOutgoingConnection;
      delete duplicatedData.isTransferringGlow;
      return {
        ...node,
        id,
        selected: false,
        position: { x: node.position.x + 48, y: node.position.y + 48 },
        data: duplicatedData,
      } satisfies WorkflowNode;
    });
    const duplicatedEdges = copied.edges.flatMap((edge, index) => {
      const source = idMap.get(edge.source);
      const target = idMap.get(edge.target);
      if (!source || !target) return [];
      return [
        {
          ...edge,
          id: `edge-${source}-to-${target}-${Date.now()}-${index}`,
          source,
          target,
          selected: false,
        } satisfies WorkflowEdge,
      ];
    });

    setNodes((current) => [...current, ...duplicatedNodes]);
    setEdges((current) => [...current, ...duplicatedEdges]);
    setSelectedNodeId(duplicatedNodes[0]?.id ?? null);
    toast.success("Workflow pasted", {
      description: `${duplicatedNodes.length} nodes and ${duplicatedEdges.length} connections duplicated.`,
    });
  }, [locked, setEdges, setNodes]);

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
      await workflowService.delete(activeWorkflowId);
      setNodes([]);
      setEdges([]);
      setWorkflowName("My workflow");
      setActiveWorkflowId(`workflow-${Date.now()}`);
      setRunNodeStatuses(undefined);
      setLocked(false);
      nodeSequence.current = 0;
      resetDraft();
      setPanelOpen(true);
      toast.success("Current workflow deleted", {
        description: "Other saved workflows and vetted templates were not changed.",
      });
    } catch (error) {
      toast.error("Unable to delete workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [activeWorkflowId, resetDraft, setEdges, setNodes, workflowName]);

  const run = useCallback(async () => {
    if (runInProgress) return;
    const validation = validate();
    if (!validation.valid) return;
    const payload = serializeWorkflow(definition());
    setLocked(true);
    setPanelOpen(false);
    setRunInProgress(true);
    setRunNodeStatuses(Object.fromEntries(nodes.map((node) => [node.id, "pending" as const])));
    try {
      await workflowService.run(payload);
      toast.success("Workflow run submitted", {
        description: `${payload.workflow.nodes.length} nodes · ${payload.workflow.edges.length} relationships`,
      });
    } catch (error) {
      setRunInProgress(false);
      toast.error("Workflow run failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, nodes, runInProgress, validate]);

  const activeProvider = presentedDraft ? findProvider(presentedDraft.providerId) : undefined;

  const connectedNodeIds = useMemo(
    () => new Set(edges.flatMap((edge) => [edge.source, edge.target])),
    [edges],
  );
  const outgoingNodeIds = useMemo(() => new Set(edges.map((edge) => edge.source)), [edges]);
  const renderedEdges = useMemo(() => {
    const configuredNodeIds = new Set(
      nodes.filter((node) => node.data.configurationStatus === "configured").map((node) => node.id),
    );
    return edges.map((edge) => {
      if (runNodeStatuses) {
        const sourceStatus = runNodeStatuses[edge.source] ?? "pending";
        const targetStatus = runNodeStatuses[edge.target] ?? "pending";
        const color =
          targetStatus === "failed"
            ? "#dc4c4c"
            : targetStatus === "running"
              ? "#ed8b2d"
              : sourceStatus === "succeeded" && targetStatus === "succeeded"
                ? "#22a06b"
                : "#9aa3ad";
        return {
          ...edge,
          className: "workflow-edge--run",
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
          style: { ...edge.style, stroke: color, strokeWidth: 2 },
        };
      }
      const configured = configuredNodeIds.has(edge.source) && configuredNodeIds.has(edge.target);
      const color = configured ? "#22a06b" : "#d7a625";
      return {
        ...edge,
        className: configured ? "workflow-edge--connected" : "workflow-edge--pending",
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        style: { ...edge.style, stroke: color, strokeWidth: 2 },
      };
    });
  }, [edges, nodes, runNodeStatuses]);
  const renderedNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          isConnected: connectedNodeIds.has(node.id),
          hasOutgoingConnection: outgoingNodeIds.has(node.id),
          isTransferringGlow: glowTransferNodeIds.has(node.id),
          isLocked: locked,
          ...(runNodeStatuses ? { runStatus: runNodeStatuses[node.id] ?? "pending" } : {}),
        },
      })),
    [connectedNodeIds, glowTransferNodeIds, locked, nodes, outgoingNodeIds, runNodeStatuses],
  );

  return (
    <AppShell
      title={workflowName}
      breadcrumb={["workflows", "canvas", workflowName]}
      customHeader={() => (
        <WorkflowHeader
          onSave={() => void save()}
          onRun={() => void run()}
          onDelete={() => void deleteWorkflow()}
          onDuplicate={duplicateWorkflow}
          onExport={exportWorkflow}
          onRename={rename}
          locked={locked}
          running={runInProgress}
          onToggleLock={() => {
            if (runId) {
              toast.info("Saved run snapshots are read-only.");
              return;
            }
            setLocked((current) => {
              const next = !current;
              if (next) {
                resetDraft();
                setPanelOpen(false);
              }
              return next;
            });
          }}
          workflowName={workflowName}
          version={version}
        />
      )}
      mainClassName="flex min-h-[620px] overflow-hidden bg-background p-0 md:p-0"
      hideFooter
    >
      <div className="relative flex min-h-0 min-w-0 flex-1">
        <section
          ref={canvasRef}
          tabIndex={0}
          onPaste={(event) => {
            if (!workflowClipboardRef.current) return;
            event.preventDefault();
            pasteDuplicatedWorkflow();
          }}
          className="relative min-w-0 flex-1 bg-background outline-none"
        >
          <WorkflowNodeActionsContext.Provider value={nodeActions}>
            <ReactFlow<WorkflowNode, WorkflowEdge>
              nodes={renderedNodes}
              edges={renderedEdges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => editNode(node.id)}
              onSelectionChange={({ nodes: selectedNodes }) =>
                setSelectedNodeId(selectedNodes[0]?.id ?? null)
              }
              onBeforeDelete={async ({ nodes: nodesToDelete }) =>
                !locked &&
                (nodesToDelete.length === 0 ||
                  window.confirm("Delete the selected node and its connected edges?"))
              }
              deleteKeyCode={locked ? null : ["Backspace", "Delete"]}
              nodesDraggable={!locked}
              nodesConnectable={!locked}
              edgesReconnectable={!locked}
              elementsSelectable
              selectionOnDrag
              selectionMode={SelectionMode.Partial}
              panOnDrag={[1, 2]}
              panOnScroll
              fitView
              colorMode="light"
              defaultEdgeOptions={{
                type: "smoothstep",
                className: "workflow-edge--connected",
                style: { stroke: "#22a06b", strokeWidth: 2 },
                markerEnd: { type: MarkerType.ArrowClosed, color: "#22a06b" },
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#c7d0dc" />
            </ReactFlow>
          </WorkflowNodeActionsContext.Provider>

          {nodes.length === 0 && !locked ? (
            <button
              type="button"
              onClick={() => {
                resetDraft();
                setPanelOpen(true);
              }}
              className="workflow-empty-node absolute left-1/2 top-1/2 z-10 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl text-primary"
              aria-label="Add first node"
            >
              <Plus className="size-5" />
            </button>
          ) : null}
          <CanvasControls />
          {!panelOpen && !locked ? (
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

        {nodePanelMounted ? (
          <AddNodePanel
            visible={nodePanelVisible}
            onSelectProvider={selectProvider}
            onClose={closePanel}
          />
        ) : null}

        {presentedDraft && activeProvider && typeof document !== "undefined"
          ? createPortal(
              <>
                <div
                  aria-hidden="true"
                  className={cn(
                    "configuration-backdrop fixed inset-0 z-[900]",
                    configurationVisible
                      ? "configuration-backdrop--visible"
                      : "configuration-backdrop--hidden",
                  )}
                />
                <div
                  className={cn(
                    "configuration-modal-layer fixed inset-0 z-[910] grid place-items-center p-4",
                    configurationVisible
                      ? "configuration-modal-layer--visible"
                      : "configuration-modal-layer--hidden",
                  )}
                >
                  <ProviderConfigurationPanel
                    key={`${presentedDraft.mode}-${presentedDraft.editingNodeId ?? activeProvider.id}`}
                    provider={activeProvider}
                    initialValues={presentedDraft.values}
                    editing={presentedDraft.mode === "edit"}
                    onBack={() => resetDraft(true)}
                    onCancel={() => resetDraft()}
                    onClose={closePanel}
                    onSubmit={saveConfiguredNode}
                    {...(presentedDraft.mode === "edit" && presentedDraft.editingNodeId
                      ? { onDelete: () => deleteNode(presentedDraft.editingNodeId!) }
                      : {})}
                  />
                </div>
              </>,
              document.body,
            )
          : null}
      </div>
    </AppShell>
  );
}

export function WorkflowCanvas({ workflowId, runId }: { workflowId?: string; runId?: string }) {
  return (
    <ReactFlowProvider>
      <WorkflowWorkspace {...(workflowId ? { workflowId } : {})} {...(runId ? { runId } : {})} />
    </ReactFlowProvider>
  );
}
