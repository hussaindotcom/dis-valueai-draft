import { BaseEdge, EdgeLabelRenderer, useNodes, useReactFlow, type EdgeProps } from "@xyflow/react";
import { Plus, RotateCcw } from "lucide-react";
import { useMemo, useRef } from "react";

import {
  curveBlocked,
  defaultBezierControlPoints,
  legacyWaypointRoute,
  routePath,
  routeThroughWaypoints,
  routeWorkflowEdge,
  simplifyRoute,
} from "./edge-routing";
import type { WorkflowEdge, WorkflowNode, WorkflowPoint } from "./types";

export function EditableWorkflowEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerEnd,
  style,
  selected,
  data,
}: EdgeProps<WorkflowEdge>) {
  const nodes = useNodes<WorkflowNode>();
  const { screenToFlowPosition, setEdges } = useReactFlow<WorkflowNode, WorkflowEdge>();
  const dragRoute = useRef<WorkflowPoint[] | null>(null);
  const dragBezierControl = useRef<{
    index: 0 | 1;
    controls: [WorkflowPoint, WorkflowPoint];
  } | null>(null);
  const start = useMemo(() => ({ x: sourceX, y: sourceY }), [sourceX, sourceY]);
  const end = useMemo(() => ({ x: targetX, y: targetY }), [targetX, targetY]);
  const rectangles = useMemo(
    () =>
      nodes.map((node) => ({
        id: node.id,
        x: node.position.x,
        y: node.position.y,
        width: node.measured?.width ?? node.width ?? 176,
        height: node.measured?.height ?? node.height ?? 66,
      })),
    [nodes],
  );
  const points = useMemo(
    () =>
      data?.waypoints?.length
        ? routeThroughWaypoints(start, end, data.waypoints)
        : data?.waypoint
          ? legacyWaypointRoute(start, end, data.waypoint)
          : routeWorkflowEdge(
              start,
              end,
              rectangles.filter((rect) => rect.id !== source && rect.id !== target),
              rectangles.filter((rect) => rect.id === source || rect.id === target),
            ),
    [data, end, rectangles, source, start, target],
  );
  const bezierControlPoints = data?.bezierControlPoints ?? defaultBezierControlPoints(start, end);
  const hasEditableBezier =
    points.length === 2 && start.x < end.x && start.y !== end.y;
  const path = routePath(points, hasEditableBezier ? bezierControlPoints : undefined);
  const segments = points.slice(0, -1).map((point, index) => ({
    index,
    a: point,
    b: points[index + 1]!,
    length: Math.abs(point.x - points[index + 1]!.x) + Math.abs(point.y - points[index + 1]!.y),
  }));
  const longest = [...segments].sort((a, b) => b.length - a.length)[0];
  const center = longest
    ? { x: (longest.a.x + longest.b.x) / 2, y: (longest.a.y + longest.b.y) / 2 }
    : start;

  const saveRoute = (route: WorkflowPoint[] | null) =>
    setEdges((edges) =>
      edges.map((edge) =>
        edge.id === id ? { ...edge, data: route ? { waypoints: route.slice(1, -1) } : {} } : edge,
      ),
    );

  const addBend = () => {
    if (!longest) return;
    const { a, b, index } = longest;
    const horizontal = a.y === b.y;
    const first = horizontal
      ? { x: a.x + (b.x - a.x) / 3, y: a.y }
      : { x: a.x, y: a.y + (b.y - a.y) / 3 };
    const second = horizontal
      ? { x: a.x + ((b.x - a.x) * 2) / 3, y: b.y }
      : { x: b.x, y: a.y + ((b.y - a.y) * 2) / 3 };
    const offset = horizontal ? { x: 0, y: -56 } : { x: 56, y: 0 };
    saveRoute(
      simplifyRoute([
        ...points.slice(0, index + 1),
        first,
        { x: first.x + offset.x, y: first.y + offset.y },
        { x: second.x + offset.x, y: second.y + offset.y },
        second,
        ...points.slice(index + 1),
      ]),
    );
  };

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        {...(markerEnd ? { markerEnd } : {})}
        {...(style ? { style } : {})}
        interactionWidth={28}
      />
      {selected ? (
        <EdgeLabelRenderer>
          {hasEditableBezier
            ? bezierControlPoints.map((control, index) => (
                <button
                  key={`bezier-control-${index}`}
                  type="button"
                  className="nodrag nopan absolute z-20 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 shadow-md hover:scale-125"
                  style={{
                    transform: `translate(-50%, -50%) translate(${control.x}px, ${control.y}px)`,
                    pointerEvents: "all",
                  }}
                  title={`Drag Bezier control point ${index + 1}`}
                  aria-label={`Drag Bezier control point ${index + 1}`}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    dragBezierControl.current = {
                      index: index === 0 ? 0 : 1,
                      controls: [
                        { ...bezierControlPoints[0] },
                        { ...bezierControlPoints[1] },
                      ],
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const drag = dragBezierControl.current;
                    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !drag) return;
                    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
                    const controls: [WorkflowPoint, WorkflowPoint] = [
                      { ...drag.controls[0] },
                      { ...drag.controls[1] },
                    ];
                    controls[drag.index] = point;
                    if (
                      curveBlocked(
                        start,
                        controls[0],
                        controls[1],
                        end,
                        rectangles.filter((rect) => rect.id !== source && rect.id !== target),
                      )
                    )
                      return;
                    drag.controls = controls;
                    setEdges((edges) =>
                      edges.map((edge) =>
                        edge.id === id
                          ? { ...edge, data: { ...edge.data, bezierControlPoints: controls } }
                          : edge,
                      ),
                    );
                  }}
                  onPointerUp={() => {
                    dragBezierControl.current = null;
                  }}
                  onPointerCancel={() => {
                    dragBezierControl.current = null;
                  }}
                />
              ))
            : null}
          {segments
            .filter(
              (segment) =>
                segment.index > 0 && segment.index < points.length - 2 && segment.length >= 28,
            )
            .map((segment) => {
              const horizontal = segment.a.y === segment.b.y;
              const x = (segment.a.x + segment.b.x) / 2;
              const y = (segment.a.y + segment.b.y) / 2;
              return (
                <button
                  key={segment.index}
                  type="button"
                  className={`nodrag nopan absolute z-10 grid size-3 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-sm border border-white bg-blue-600 shadow-sm hover:scale-125 ${horizontal ? "cursor-ns-resize" : "cursor-ew-resize"}`}
                  style={{
                    transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
                    pointerEvents: "all",
                  }}
                  title="Drag this segment. Double-click to remove its bends."
                  aria-label="Drag connection segment; double-click to remove bends"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    dragRoute.current = points.map((point) => ({ ...point }));
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    if (
                      !event.currentTarget.hasPointerCapture(event.pointerId) ||
                      !dragRoute.current
                    )
                      return;
                    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
                    const route = dragRoute.current.map((item) => ({ ...item }));
                    if (horizontal) {
                      route[segment.index]!.y = point.y;
                      route[segment.index + 1]!.y = point.y;
                    } else {
                      route[segment.index]!.x = point.x;
                      route[segment.index + 1]!.x = point.x;
                    }
                    saveRoute(route);
                  }}
                  onPointerUp={() => {
                    dragRoute.current = null;
                  }}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    saveRoute(
                      simplifyRoute(
                        points.filter(
                          (_, index) => index !== segment.index && index !== segment.index + 1,
                        ),
                      ),
                    );
                  }}
                />
              );
            })}
          <div
            className="nodrag nopan absolute z-10 flex -translate-x-1/2 -translate-y-full gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-md"
            style={{
              transform: `translate(-50%, -100%) translate(${center.x}px, ${center.y - 12}px)`,
              pointerEvents: "all",
            }}
          >
            <button
              type="button"
              onClick={addBend}
              className="rounded p-1 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
              title="Add bend"
              aria-label="Add bend"
            >
              <Plus className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => saveRoute(null)}
              className="rounded p-1 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
              title="Reset automatic route"
              aria-label="Reset automatic route"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
