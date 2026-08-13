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
import { LocateFixed, Minus, MousePointer2, Plus, PanelRightOpen } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Button } from "@/components/ui/button";
import { AddNodePanel } from "./AddNodePanel";
import { createWorkflowNodeData, workflowCatalog } from "./catalog";
import type {
  CatalogBranch,
  CatalogNode,
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
} from "./types";
import { WorkflowHeader } from "./WorkflowHeader";
import { WorkflowNodeCard } from "./WorkflowNodeCard";
import { workflowService } from "./workflow-service";
import { serializeWorkflow, validateWorkflow } from "./workflow-utils";

const workflowMeta = { id: "my-workflow", name: "My workflow", version: "1.0.0" } as const;
const nodeTypes = { workflow: WorkflowNodeCard };

function findCatalogNode(
  branches: CatalogBranch[],
  technicalType: string,
): CatalogNode | undefined {
  for (const branch of branches) {
    const match = branch.nodes?.find((node) => node.technicalType === technicalType);
    if (match) return match;
    const nested = branch.children && findCatalogNode(branch.children, technicalType);
    if (nested) return nested;
  }
  return undefined;
}

function CanvasControls() {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const controlClass =
    "grid size-8 place-items-center border-r border-[#343b45] text-[#a9b2be] last:border-r-0 hover:bg-[#29303a] hover:text-white";
  return (
    <div className="absolute bottom-4 left-4 z-10 flex overflow-hidden rounded border border-[#343b45] bg-[#1b2027] shadow-sm">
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
        className={`${controlClass} bg-[#29303a] text-[#dce3eb]`}
        aria-label="Select"
      >
        <MousePointer2 className="size-3.5" />
      </button>
    </div>
  );
}

function WorkflowWorkspace() {
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WorkflowEdge>([]);
  const [panelOpen, setPanelOpen] = useState(true);
  const nodeSequence = useRef(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow<WorkflowNode, WorkflowEdge>();

  const definition = useCallback(
    (): WorkflowDefinition => ({ ...workflowMeta, nodes, edges }),
    [edges, nodes],
  );

  const addNode = useCallback(
    (item: CatalogNode, position?: { x: number; y: number }) => {
      const id = `node-${Date.now()}-${++nodeSequence.current}`;
      const rect = canvasRef.current?.getBoundingClientRect();
      const center = rect
        ? screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
        : { x: 320, y: 240 };
      setNodes((current) => [
        ...current,
        {
          id,
          type: "workflow",
          position: position ?? { x: center.x - 120, y: center.y - 35 },
          data: createWorkflowNodeData(item),
        },
      ]);
      toast.success(`${item.label} added`);
    },
    [screenToFlowPosition, setNodes],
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
        addEdge(
          {
            ...connection,
            id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
            type: "smoothstep",
            markerEnd: { type: MarkerType.ArrowClosed, color: "#6f99c5", width: 16, height: 16 },
            style: { stroke: "#6f99c5", strokeWidth: 1.5 },
          },
          current,
        ),
      );
    },
    [edges, nodes, setEdges],
  );

  const validate = useCallback(() => {
    const result = validateWorkflow(definition());
    if (!result.valid) {
      toast.error("Workflow validation failed", { description: result.errors.join(" ") });
      return result;
    }
    toast.success("Workflow is valid", {
      description: result.warnings.length
        ? result.warnings.join(" ")
        : `${nodes.length} nodes · ${edges.length} relationships`,
    });
    return result;
  }, [definition, edges.length, nodes.length]);

  const save = useCallback(async () => {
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
  }, [definition]);

  const run = useCallback(async () => {
    const result = validate();
    if (!result.valid) return;
    const payload = serializeWorkflow(definition());
    try {
      await workflowService.run(payload);
      toast.success("Workflow run submitted", {
        description: `${payload.nodes.length} nodes · ${payload.edges.length} relationships`,
      });
    } catch (error) {
      toast.error("Run not submitted", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, [definition, validate]);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const technicalType = event.dataTransfer.getData("application/value-ai-node");
      const item = findCatalogNode(workflowCatalog, technicalType);
      if (!item) return;
      addNode(item, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
    },
    [addNode, screenToFlowPosition],
  );

  return (
    <AppShell
      title="My workflow"
      breadcrumb={["workflows", "canvas", "My workflow"]}
      customHeader={({ openCopilot }) => (
        <WorkflowHeader
          onSave={() => void save()}
          onValidate={() => void validate()}
          onRun={() => void run()}
          onCopilot={openCopilot}
          onPublish={() => toast.success("My workflow v1.0.0 published")}
        />
      )}
      mainClassName="flex min-h-[620px] overflow-hidden bg-[#11151a] p-0 md:p-0"
      hideFooter
    >
      <div className="flex min-h-0 min-w-0 flex-1">
        <section
          ref={canvasRef}
          className="relative min-w-0 flex-1 bg-[#11151a]"
          onDrop={onDrop}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
          }}
        >
          <ReactFlow<WorkflowNode, WorkflowEdge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            deleteKeyCode={["Backspace", "Delete"]}
            selectionMode={SelectionMode.Partial}
            panOnScroll
            fitView
            colorMode="dark"
            defaultEdgeOptions={{ type: "smoothstep", markerEnd: { type: MarkerType.ArrowClosed } }}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#343a43" />
          </ReactFlow>

          {nodes.length === 0 ? (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded border border-[#39414c] bg-[#1a1f26] px-4 py-3 text-xs text-[#cbd2db] shadow-sm hover:border-[#53779d] hover:bg-[#20262e]"
            >
              <span className="grid size-6 place-items-center rounded border border-[#496b8e] bg-[#213246] text-[#83b3e4]">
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
              onClick={() => setPanelOpen(true)}
              className="absolute right-4 top-4 z-10 gap-1.5 border-[#3b4653] bg-[#1b2027] text-[#cbd3dc] shadow-none hover:bg-[#272d35]"
            >
              <PanelRightOpen className="size-3.5" /> Add Node
            </Button>
          ) : null}
        </section>
        {panelOpen ? (
          <AddNodePanel onAdd={(item) => addNode(item)} onClose={() => setPanelOpen(false)} />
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
