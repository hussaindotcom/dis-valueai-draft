import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  useReactFlow,
  type EdgeProps,
} from "@xyflow/react";

import type { WorkflowEdge, WorkflowNode } from "./types";

export function EditableWorkflowEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  markerEnd, style, selected, data,
}: EdgeProps<WorkflowEdge>) {
  const { screenToFlowPosition, updateEdgeData, setEdges } = useReactFlow<WorkflowNode, WorkflowEdge>();
  const waypoint = data?.waypoint;
  const [defaultPath, labelX, labelY] = getSmoothStepPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 12,
  });
  const path = waypoint
    ? `M ${sourceX},${sourceY} L ${waypoint.x},${sourceY} L ${waypoint.x},${waypoint.y} L ${targetX},${waypoint.y} L ${targetX},${targetY}`
    : defaultPath;
  const handleX = waypoint?.x ?? labelX;
  const handleY = waypoint?.y ?? labelY;

  return (
    <>
      <BaseEdge id={id} path={path} {...(markerEnd ? { markerEnd } : {})} {...(style ? { style } : {})} interactionWidth={24} />
      {selected ? (
        <EdgeLabelRenderer>
          <button
            type="button"
            className="nodrag nopan absolute z-10 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-blue-600 shadow-md cursor-move"
            style={{ transform: `translate(-50%, -50%) translate(${handleX}px, ${handleY}px)`, pointerEvents: "all" }}
            title="Drag to reroute this connection. Double-click to reset."
            aria-label="Drag to reroute connection; double-click to reset"
            onPointerDown={(event) => {
              event.stopPropagation();
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
              updateEdgeData(id, { waypoint: point });
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              setEdges((edges) => edges.map((edge) => edge.id === id
                ? { ...edge, data: {} }
                : edge));
            }}
          >
            <span className="size-1.5 rounded-full bg-white" />
          </button>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
