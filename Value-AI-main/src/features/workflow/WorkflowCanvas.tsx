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
import { LocateFixed, Minus, PanelRightOpen, Plus, ScanLine } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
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
import { Textarea } from "@/components/ui/textarea";
import { AddNodePanel } from "./AddNodePanel";
import {
  createConfiguredNodeData,
  findProvider,
  findProviderForRuntime,
  workflowCatalog,
} from "./catalog";
import { mergeDiscoveredCapabilities } from "./discovered-capabilities";
import { EditableWorkflowEdge } from "./EditableWorkflowEdge";
import { tidyWorkflow } from "./workflow-layout";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import { platformApi } from "@/lib/platform-api";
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
import { configuredCredentialMarker, workflowService } from "./workflow-service";
import { serializeWorkflow, toPlatformDefinition, validateWorkflow } from "./workflow-utils";

const newWorkflowId = "my-workflow";
const nodeTypes = { configuredWorkflowNode: WorkflowNodeCard };
const edgeTypes = { editable: EditableWorkflowEdge };
const horizontalSpacing = 360;

function CanvasControls({ onTidy }: { onTidy: () => void }) {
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
        onClick={onTidy}
        className={`${controlClass} w-auto gap-1.5 px-2.5 text-foreground`}
        aria-label="Tidy workflow"
        title="Arrange workflow; pinned nodes stay in place"
      >
        <ScanLine className="size-3.5" />
        <span className="text-[11px] font-medium">Tidy</span>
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
    type: "editable",
    className: "workflow-edge--pending",
    markerEnd: { type: MarkerType.ArrowClosed, color: "#d7a625", width: 16, height: 16 },
    style: { stroke: "#d7a625", strokeWidth: 2 },
  };
}

function WorkflowWorkspace({ workflowId: persistedWorkflowId }: { workflowId?: string }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const [workflowName, setWorkflowName] = useState(
    () => workflowService.rememberedName() ?? "My workflow",
  );
  const [workflowDescription, setWorkflowDescription] = useState(
    () => workflowService.rememberedDescription() ?? "",
  );
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [publishTitle, setPublishTitle] = useState("");
  const [publishDescription, setPublishDescription] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [newWorkflowDialogOpen, setNewWorkflowDialogOpen] = useState(false);
  const [deletingWorkflow, setDeletingWorkflow] = useState(false);
  const [version, setVersion] = useState("1.0.0");
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelWidth, setPanelWidth] = useState(340);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [draftConfiguration, setDraftConfiguration] = useState<DraftConfiguration | null>(null);
  const [pendingConnectionSourceId, setPendingConnectionSourceId] = useState<string | null>(null);
  const [catalogSource, setCatalogSource] = useState(workflowCatalog);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string>();
  const [glowTransferNodeIds, setGlowTransferNodeIds] = useState<Set<string>>(() => new Set());
  const nodeSequence = useRef(0);
  const glowTransferTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const workflowClipboardRef = useRef<{ nodes: WorkflowNode[]; edges: WorkflowEdge[] } | null>(
    null,
  );
  const canvasRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, fitView } = useReactFlow<WorkflowNode, WorkflowEdge>();
  const { data: authenticatedUser, isLoading: userLoading } = useAuthenticatedUser();
  const userScope = authenticatedUser
    ? JSON.stringify({
        identity: (authenticatedUser.username?.trim() || authenticatedUser.email?.trim() || "")
          .toLowerCase(),
        roles: [...(authenticatedUser.roles ?? [])].sort(),
      })
    : undefined;

  useEffect(() => {
    if (!nodes.length) return;
    const timer = window.setTimeout(() => void fitView({ padding: 0.2, duration: 250 }), 80);
    return () => window.clearTimeout(timer);
  }, [panelOpen, fitView, nodes.length]);

  useEffect(() => {
    let cancelled = false;
    async function loadCapabilityCatalog() {
      try {
        const discovered = await platformApi.listEffectiveCapabilities();
        if (cancelled) return;
        setCatalogSource(mergeDiscoveredCapabilities(workflowCatalog, discovered.items));
        setCatalogError(undefined);
      } catch (error) {
        if (cancelled) return;
        setCatalogError(
          error instanceof Error
            ? `Effective capabilities are unavailable: ${error.message}`
            : "Effective capabilities are unavailable.",
        );
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    }
    void loadCapabilityCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (userLoading || userScope === undefined) return;
    const userScopeChanged = workflowService.syncUserScope(userScope);
    if (userScopeChanged) {
      setWorkflowName("My workflow");
      setWorkflowDescription("");
      setVersion("1.0.0");
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setDraftConfiguration(null);
      setPendingConnectionSourceId(null);
      setPanelOpen(true);
      nodeSequence.current = 0;
    }
    if (persistedWorkflowId) {
      let active = true;
      void Promise.all([
        platformApi.getWorkflowDraft(persistedWorkflowId),
        platformApi.listWorkflowVersions(persistedWorkflowId),
      ])
        .then(([draft, versions]) => {
          if (!active) return;
          const restoredNodes = draft.definition.nodes.flatMap((node, index) => {
            const provider = findProviderForRuntime(node);
            if (!provider) return [];
            const rawParameters = (node.parameters ?? {}) as WorkflowNodeConfiguration;
            const config = {
              ...rawParameters,
              ...(provider.parameters.some((parameter) => parameter.id === "nodeName")
                ? { nodeName: node.label }
                : {}),
            };
            return [
              {
                id: node.key,
                type: "configuredWorkflowNode" as const,
                position: node.position ?? { x: 120 + index * horizontalSpacing, y: 240 },
                data: {
                  ...createConfiguredNodeData(provider, config),
                  layoutPinned: node.layout_pinned === true,
                  inputBindings: Object.fromEntries(
                    (node.input_bindings ?? []).map((binding) => [
                      binding.targetPath,
                      { sourceNode: binding.sourceNode, sourcePath: binding.sourcePath },
                    ]),
                  ),
                },
              },
            ];
          });
          const restoredNodeIds = new Set(restoredNodes.map((node) => node.id));
          const restoredEdges = draft.definition.edges?.length
            ? draft.definition.edges.flatMap((edge) =>
                restoredNodeIds.has(edge.source) && restoredNodeIds.has(edge.target)
                  ? [
                      {
                        ...edge,
                        type: "editable" as const,
                        data: {
                          ...(edge.waypoint ? { waypoint: edge.waypoint } : {}),
                          ...(edge.waypoints ? { waypoints: edge.waypoints } : {}),
                          ...(edge.bezierControlPoints
                            ? { bezierControlPoints: edge.bezierControlPoints }
                            : {}),
                        },
                      },
                    ]
                  : [],
              )
            : draft.definition.nodes.flatMap((node) =>
                node.depends_on.flatMap((source, index) =>
                  restoredNodeIds.has(source) && restoredNodeIds.has(node.key)
                    ? [
                        {
                          id: `edge-${source}-to-${node.key}-${index}`,
                          source,
                          target: node.key,
                          sourceHandle: "output",
                          targetHandle: "input",
                          type: "editable" as const,
                        },
                      ]
                    : [],
                ),
              );
          setWorkflowName(draft.workflow.name);
          setWorkflowDescription(String(draft.workflow.configuration["description"] ?? ""));
          setVersion(String(versions[0]?.version ?? 0));
          setNodes(restoredNodes);
          setEdges(restoredEdges);
          nodeSequence.current = restoredNodes.length;
          setPanelOpen(restoredNodes.length === 0);
        })
        .catch((error: unknown) => {
          if (!active) return;
          toast.error("Unable to open workflow", {
            description: error instanceof Error ? error.message : "Unknown error",
          });
        });
      return () => {
        active = false;
      };
    }
    const saved = workflowService.listSaved().find((item) => item.workflow.id === newWorkflowId);
    if (!saved) return;
    const restoredNodes = saved.workflow.nodes.flatMap((node) => {
      const provider = findProvider(node.providerId);
      if (!provider) return [];
      return [
        {
          id: node.id,
          type: "configuredWorkflowNode" as const,
          position: node.position,
          data: {
            ...createConfiguredNodeData(provider, node.config),
            layoutPinned: node.layoutPinned === true,
            ...(node.inputBindings ? { inputBindings: node.inputBindings } : {}),
          },
        },
      ];
    });
    const restoredNodeIds = new Set(restoredNodes.map((node) => node.id));
    setWorkflowName(workflowService.rememberedName() ?? saved.workflow.name);
    setNodes(restoredNodes);
    setEdges(
      saved.workflow.edges.flatMap((edge) =>
        restoredNodeIds.has(edge.source) && restoredNodeIds.has(edge.target)
          ? [
              {
                ...edge,
                type: "editable" as const,
                data: {
                  ...(edge.waypoint ? { waypoint: edge.waypoint } : {}),
                  ...(edge.waypoints ? { waypoints: edge.waypoints } : {}),
                  ...(edge.bezierControlPoints
                    ? { bezierControlPoints: edge.bezierControlPoints }
                    : {}),
                },
              },
            ]
          : [],
      ),
    );
    nodeSequence.current = restoredNodes.length;
    if (restoredNodes.length) setPanelOpen(false);
  }, [persistedWorkflowId, setEdges, setNodes, userLoading, userScope]);

  // Capability revisions can disappear between saves. Never retain invisible
  // orphan edges after their pinned source or target node is no longer loadable.
  useEffect(() => {
    const nodeIds = new Set(nodes.map((node) => node.id));
    setEdges((current) => {
      const connected = current.filter(
        (edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target),
      );
      return connected.length === current.length ? current : connected;
    });
  }, [nodes, setEdges]);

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

  const definition = useCallback(
    (): WorkflowDefinition => ({
      id: persistedWorkflowId ?? newWorkflowId,
      name: workflowName,
      version,
      nodes,
      edges,
      hasUnsavedDraft: draftConfiguration !== null,
    }),
    [draftConfiguration, edges, nodes, persistedWorkflowId, version, workflowName],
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

  const selectProvider = useCallback((provider: ProviderNodeDefinition) => {
    setSelectedNodeId(null);
    setDraftConfiguration({
      mode: "create",
      providerId: provider.id,
      values: defaultConfiguration(provider),
    });
    setPanelOpen(true);
  }, []);

  const saveConfiguredNode = useCallback(
    (
      config: WorkflowNodeConfiguration,
      bindings: Record<string, { sourceNode: string; sourcePath: string }>,
    ) => {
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
              ? {
                  ...node,
                  data: {
                    ...createConfiguredNodeData(provider, config),
                    inputBindings: bindings,
                    layoutPinned: node.data.layoutPinned === true,
                  },
                }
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
        data: { ...createConfiguredNodeData(provider, config), inputBindings: bindings },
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

  const togglePin = useCallback(
    (nodeId: string) =>
      setNodes((current) =>
        current.map((node) =>
          node.id === nodeId
            ? { ...node, data: { ...node.data, layoutPinned: !node.data.layoutPinned } }
            : node,
        ),
      ),
    [setNodes],
  );

  const nodeActions = useMemo(
    () => ({ editNode, addNextNode, deleteNode, togglePin }),
    [addNextNode, deleteNode, editNode, togglePin],
  );

  const tidy = useCallback(() => {
    const arranged = tidyWorkflow(nodes, edges);
    const moved = new Set(
      arranged
        .filter(
          (node, index) =>
            node.position.x !== nodes[index]?.position.x ||
            node.position.y !== nodes[index]?.position.y,
        )
        .map((node) => node.id),
    );
    setNodes(arranged);
    setEdges((current) =>
      current.map((edge) =>
        moved.has(edge.source) || moved.has(edge.target) ? { ...edge, data: {} } : edge,
      ),
    );
    window.setTimeout(() => void fitView({ padding: 0.2, duration: 350 }), 30);
  }, [edges, fitView, nodes, setEdges, setNodes]);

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
      triggerGlowTransfer(connection.source);
    },
    [edges, nodes, setEdges, triggerGlowTransfer],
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

  const markAwsCredentialsConfigured = useCallback(() => {
    setNodes((current) =>
      current.map((node) =>
        node.data.providerId === "aws_rds_credentials"
          ? {
              ...node,
              data: {
                ...node.data,
                config: {
                  ...node.data.config,
                  aws_access_key_id: configuredCredentialMarker,
                  aws_secret_access_key: configuredCredentialMarker,
                },
              },
            }
          : node,
      ),
    );
  }, [setNodes]);

  const save = useCallback(async () => {
    try {
      const payload = serializeWorkflow(definition());
      if (persistedWorkflowId) {
        await platformApi.updateWorkflowDraft(
          persistedWorkflowId,
          payload.workflow.name,
          workflowDescription,
          toPlatformDefinition(payload),
        );
      } else {
        await workflowService.save(payload, workflowDescription);
      }
      markAwsCredentialsConfigured();
      toast.success("Workflow saved", {
        description:
          "Saved to My Workflows as an editable draft. Validate it before publishing or running.",
      });
    } catch (error) {
      toast.error("Unable to save workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, markAwsCredentialsConfigured, persistedWorkflowId, workflowDescription]);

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
          data: {
            ...(edge.data?.waypoints
              ? {
                  waypoints: edge.data.waypoints.map((point) => ({
                    x: point.x + 48,
                    y: point.y + 48,
                  })),
                }
              : {}),
            ...(edge.data?.waypoint
              ? { waypoint: { x: edge.data.waypoint.x + 48, y: edge.data.waypoint.y + 48 } }
              : {}),
            ...(edge.data?.bezierControlPoints
              ? {
                  bezierControlPoints: [
                    {
                      x: edge.data.bezierControlPoints[0].x + 48,
                      y: edge.data.bezierControlPoints[0].y + 48,
                    },
                    {
                      x: edge.data.bezierControlPoints[1].x + 48,
                      y: edge.data.bezierControlPoints[1].y + 48,
                    },
                  ],
                }
              : {}),
          },
        } satisfies WorkflowEdge,
      ];
    });

    setNodes((current) => [...current, ...duplicatedNodes]);
    setEdges((current) => [...current, ...duplicatedEdges]);
    setSelectedNodeId(duplicatedNodes[0]?.id ?? null);
    toast.success("Workflow pasted", {
      description: `${duplicatedNodes.length} nodes and ${duplicatedEdges.length} connections duplicated.`,
    });
  }, [setEdges, setNodes]);

  const openPublishDialog = useCallback(() => {
    const validation = validate();
    if (!validation.valid) return;
    setPublishTitle(workflowName);
    setPublishDescription(workflowDescription);
    setPublishDialogOpen(true);
  }, [validate, workflowDescription, workflowName]);

  const publish = useCallback(async () => {
    const title = publishTitle.trim();
    const description = publishDescription.trim();
    if (title.length < 2) {
      toast.error("Enter a workflow title with at least 2 characters.");
      return;
    }
    if (!description) {
      toast.error("Add a short description so users know what this workflow does.");
      return;
    }
    setPublishing(true);
    try {
      const payload = serializeWorkflow({ ...definition(), name: title });
      const result = persistedWorkflowId
        ? await (async () => {
            await platformApi.updateWorkflowDraft(
              persistedWorkflowId,
              title,
              description,
              toPlatformDefinition(payload),
            );
            const published = await platformApi.publish(persistedWorkflowId);
            return { mode: "api" as const, workflowId: persistedWorkflowId, ...published };
          })()
        : await workflowService.publish(payload, description);
      setWorkflowName(title);
      setWorkflowDescription(description);
      if ("version" in result) setVersion(String(result.version));
      workflowService.rememberName(title);
      workflowService.rememberDescription(description);
      markAwsCredentialsConfigured();
      setPublishDialogOpen(false);
      const publishPending = "status" in result && result.status === "pending";
      toast.success(
        publishPending
          ? `${payload.workflow.name} sent for approval`
          : `${payload.workflow.name} published`,
        {
          description: publishPending
            ? "An administrator can review the request from Approvals."
            : "Available under Published Workflows.",
        },
      );
    } catch (error) {
      toast.error("Unable to publish workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setPublishing(false);
    }
  }, [
    definition,
    markAwsCredentialsConfigured,
    persistedWorkflowId,
    publishDescription,
    publishTitle,
  ]);

  const rename = useCallback((nextName: string) => {
    const trimmedName = nextName.trim();
    if (!trimmedName) {
      toast.error("Workflow name cannot be empty.");
      return;
    }
    setWorkflowName(trimmedName);
    workflowService.rememberName(trimmedName);
    toast.success(`Workflow renamed to ${trimmedName}`);
  }, []);

  const startNewWorkflow = useCallback(() => {
    workflowService.startNew();
    if (persistedWorkflowId) {
      window.location.assign("/workflows");
      return;
    }
    setNodes([]);
    setEdges([]);
    setWorkflowName("My workflow");
    setWorkflowDescription("");
    setVersion("1.0.0");
    setPublishTitle("");
    setPublishDescription("");
    nodeSequence.current = 0;
    resetDraft();
    setPanelOpen(true);
    setNewWorkflowDialogOpen(false);
    toast.success("New workflow ready", {
      description: "Your saved workflows remain available in My Workflows.",
    });
  }, [persistedWorkflowId, resetDraft, setEdges, setNodes]);

  const deleteWorkflow = useCallback(async () => {
    setDeletingWorkflow(true);
    try {
      if (persistedWorkflowId) await platformApi.deleteWorkflow(persistedWorkflowId);
      else await workflowService.delete(newWorkflowId);
      setNodes([]);
      setEdges([]);
      setWorkflowName("My workflow");
      nodeSequence.current = 0;
      resetDraft();
      setPanelOpen(true);
      setDeleteDialogOpen(false);
      toast.success("Current workflow deleted", {
        description: "The workflow and its persisted backend record were removed.",
      });
      if (persistedWorkflowId) window.location.assign("/workflows/my-workflows");
    } catch (error) {
      toast.error("Unable to delete workflow", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setDeletingWorkflow(false);
    }
  }, [persistedWorkflowId, resetDraft, setEdges, setNodes]);

  const run = useCallback(async () => {
    const validation = validate();
    if (!validation.valid) return;
    const payload = serializeWorkflow(definition());
    try {
      const result = persistedWorkflowId
        ? await (async () => {
            await platformApi.updateWorkflowDraft(
              persistedWorkflowId,
              payload.workflow.name,
              workflowDescription,
              toPlatformDefinition(payload),
            );
            return {
              mode: "api" as const,
              run: await platformApi.startRun(persistedWorkflowId, {}, { useDraft: true }),
            };
          })()
        : await workflowService.run(payload);
      toast.success("Workflow run submitted", {
        description: `${payload.workflow.nodes.length} nodes · ${payload.workflow.edges.length} relationships`,
      });
      window.location.assign(`/workflows/runs?runId=${encodeURIComponent(result.run.id)}`);
    } catch (error) {
      toast.error("Run not submitted", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, persistedWorkflowId, validate, workflowDescription]);

  const activeProvider = draftConfiguration
    ? findProvider(draftConfiguration.providerId)
    : undefined;
  const boundInputIds = useMemo(() => {
    if (!draftConfiguration || !activeProvider) return [];
    const sourceIds = new Set<string>();
    if (draftConfiguration.mode === "create" && pendingConnectionSourceId) {
      sourceIds.add(pendingConnectionSourceId);
    }
    if (draftConfiguration.mode === "edit" && draftConfiguration.editingNodeId) {
      edges
        .filter((edge) => edge.target === draftConfiguration.editingNodeId)
        .forEach((edge) => sourceIds.add(edge.source));
    }
    const outputs = new Set(
      nodes
        .filter((node) => sourceIds.has(node.id))
        .flatMap((node) => findProvider(node.data.providerId)?.outputs ?? []),
    );
    return activeProvider.inputs.filter((input) => outputs.has(input));
  }, [activeProvider, draftConfiguration, edges, nodes, pendingConnectionSourceId]);

  const bindingOptions = useMemo(() => {
    if (!draftConfiguration) return [];
    const sourceIds =
      draftConfiguration.mode === "create"
        ? pendingConnectionSourceId
          ? [pendingConnectionSourceId]
          : []
        : edges
            .filter((edge) => edge.target === draftConfiguration.editingNodeId)
            .map((edge) => edge.source);
    return nodes
      .filter((node) => sourceIds.includes(node.id))
      .flatMap((node) => {
        const provider = findProvider(node.data.providerId);
        const exposesBindableOutputs =
          provider?.runtime?.executor === "capability" ||
          provider?.id === "orchestra_monitor_platform_provisioning";
        return exposesBindableOutputs && provider
          ? provider.outputs.map((sourcePath) => ({
              sourceNode: node.id,
              sourcePath,
              label: `${node.data.config["nodeName"] || provider.label} → ${sourcePath}`,
              ...(provider.outputTypes?.[sourcePath]
                ? { type: provider.outputTypes[sourcePath] }
                : {}),
            }))
          : [];
      });
  }, [draftConfiguration, edges, nodes, pendingConnectionSourceId]);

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
      const configured = configuredNodeIds.has(edge.source) && configuredNodeIds.has(edge.target);
      const color = configured ? "#22a06b" : "#d7a625";
      return {
        ...edge,
        className: configured ? "workflow-edge--connected" : "workflow-edge--pending",
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 12, height: 12 },
        style: { ...edge.style, stroke: color, strokeWidth: 1.8 },
      };
    });
  }, [edges, nodes]);
  const renderedNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        draggable: !node.data.layoutPinned,
        data: {
          ...node.data,
          isConnected: connectedNodeIds.has(node.id),
          hasOutgoingConnection: outgoingNodeIds.has(node.id),
          isTransferringGlow: glowTransferNodeIds.has(node.id),
        },
      })),
    [connectedNodeIds, glowTransferNodeIds, nodes, outgoingNodeIds],
  );

  return (
    <AppShell
      title={workflowName}
      breadcrumb={["workflows", "canvas", workflowName]}
      customHeader={() => (
        <WorkflowHeader
          onSave={() => void save()}
          onValidate={() => void validate()}
          onRun={() => void run()}
          onPublish={openPublishDialog}
          onDelete={() => setDeleteDialogOpen(true)}
          onDuplicate={duplicateWorkflow}
          onExport={exportWorkflow}
          onRename={rename}
          onNew={() => setNewWorkflowDialogOpen(true)}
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
              edgeTypes={edgeTypes}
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
              elevateEdgesOnSelect={false}
              panOnScroll
              fitView
              colorMode="light"
              defaultEdgeOptions={{
                type: "editable",
                className: "workflow-edge--connected",
                style: { stroke: "#22a06b", strokeWidth: 2 },
                markerEnd: { type: MarkerType.ArrowClosed, color: "#22a06b" },
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#c7d0dc" />
            </ReactFlow>
          </WorkflowNodeActionsContext.Provider>

          {edges.length ? (
            <p className="pointer-events-none absolute left-4 top-4 z-10 rounded-lg bg-white/85 px-3 py-1.5 text-[11px] text-slate-600 shadow-sm">
              Select a connection to add a bend or drag a segment. Drag blue handles to reshape a
              curve. Double-click a segment to remove its bends.
            </p>
          ) : null}

          {nodes.length === 0 ? (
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
          <CanvasControls onTidy={tidy} />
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

        {panelOpen && !draftConfiguration ? (
          <AddNodePanel
            onSelectProvider={selectProvider}
            onClose={closePanel}
            catalogSource={catalogSource}
            catalogLoading={catalogLoading}
            catalogError={catalogError}
            width={panelWidth}
            onWidthChange={setPanelWidth}
            onResizeEnd={() =>
              window.setTimeout(() => void fitView({ padding: 0.2, duration: 250 }), 30)
            }
          />
        ) : null}

        {draftConfiguration && activeProvider && typeof document !== "undefined"
          ? createPortal(
              <div className="configuration-backdrop fixed inset-0 z-[100] grid place-items-center p-4">
                <ProviderConfigurationPanel
                  key={`${draftConfiguration.mode}-${draftConfiguration.editingNodeId ?? activeProvider.id}`}
                  provider={activeProvider}
                  initialValues={draftConfiguration.values}
                  editing={draftConfiguration.mode === "edit"}
                  boundInputIds={boundInputIds}
                  bindingOptions={bindingOptions}
                  initialBindings={
                    nodes.find((node) => node.id === draftConfiguration.editingNodeId)?.data
                      .inputBindings ?? {}
                  }
                  onBack={() => resetDraft(true)}
                  onCancel={() => resetDraft()}
                  onClose={closePanel}
                  onSubmit={saveConfiguredNode}
                  {...(draftConfiguration.mode === "edit" && draftConfiguration.editingNodeId
                    ? { onDelete: () => deleteNode(draftConfiguration.editingNodeId!) }
                    : {})}
                />
              </div>,
              document.body,
            )
          : null}
      </div>
      <Dialog open={newWorkflowDialogOpen} onOpenChange={setNewWorkflowDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create a new workflow?</DialogTitle>
            <DialogDescription>
              This opens a clean canvas. Workflows already saved to My Workflows are not deleted.
              Any unsaved changes on this canvas will be discarded.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => setNewWorkflowDialogOpen(false)}>
              Keep editing
            </Button>
            <Button onClick={startNewWorkflow}>Create new workflow</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={publishDialogOpen} onOpenChange={setPublishDialogOpen}>
        <DialogContent className="max-w-xl">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void publish();
            }}
          >
            <DialogHeader>
              <DialogTitle>Publish workflow</DialogTitle>
              <DialogDescription>
                Give this reusable Golden Path a clear title and description. Your saved workflow
                remains available in My Workflows.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4">
              <label className="block text-xs font-medium">
                Workflow title
                <Input
                  autoFocus
                  className="mt-1.5"
                  value={publishTitle}
                  onChange={(event) => setPublishTitle(event.target.value)}
                  minLength={2}
                  maxLength={160}
                  required
                />
              </label>
              <label className="block text-xs font-medium">
                Description
                <Textarea
                  className="mt-1.5 min-h-28 resize-y"
                  value={publishDescription}
                  onChange={(event) => setPublishDescription(event.target.value)}
                  placeholder="Explain what this workflow automates and when someone should use it."
                  maxLength={500}
                  required
                />
                <span className="mt-1 block text-right text-[10px] text-muted-foreground">
                  {publishDescription.length}/500
                </span>
              </label>
            </div>
            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                disabled={publishing}
                onClick={() => setPublishDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={publishing}>
                {publishing ? "Publishing…" : "Publish workflow"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete workflow?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{workflowName}</strong> from the canvas and Your
              workflows. Active runs are stopped, and all run history belonging to it is removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              disabled={deletingWorkflow}
              onClick={() => setDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingWorkflow}
              onClick={() => void deleteWorkflow()}
            >
              {deletingWorkflow ? "Deleting..." : "Delete workflow"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export function WorkflowCanvas({ workflowId }: { workflowId?: string } = {}) {
  return (
    <ReactFlowProvider>
      <WorkflowWorkspace workflowId={workflowId} />
    </ReactFlowProvider>
  );
}
