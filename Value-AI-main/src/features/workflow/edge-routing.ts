import type { WorkflowPoint } from "./types";

export type RoutingRect = { x: number; y: number; width: number; height: number };

const margin = 18;
const stub = 22;

export function simplifyRoute(points: WorkflowPoint[]): WorkflowPoint[] {
  const unique = points.filter(
    (point, index) =>
      index === 0 || point.x !== points[index - 1]!.x || point.y !== points[index - 1]!.y,
  );
  return unique.filter((point, index) => {
    if (index === 0 || index === unique.length - 1) return true;
    const previous = unique[index - 1]!;
    const next = unique[index + 1]!;
    return !(
      (previous.x === point.x && point.x === next.x) ||
      (previous.y === point.y && point.y === next.y)
    );
  });
}

function blocked(a: WorkflowPoint, b: WorkflowPoint, rectangles: RoutingRect[]): boolean {
  return rectangles.some((rect) => {
    const left = rect.x - margin;
    const right = rect.x + rect.width + margin;
    const top = rect.y - margin;
    const bottom = rect.y + rect.height + margin;
    if (a.y === b.y)
      return a.y > top && a.y < bottom && Math.max(a.x, b.x) > left && Math.min(a.x, b.x) < right;
    if (a.x === b.x)
      return a.x > left && a.x < right && Math.max(a.y, b.y) > top && Math.min(a.y, b.y) < bottom;
    return false;
  });
}

export function defaultBezierControlPoints(
  start: WorkflowPoint,
  end: WorkflowPoint,
): [WorkflowPoint, WorkflowPoint] {
  const handle = Math.min((end.x - start.x) / 2, Math.max(40, Math.abs(end.y - start.y) / 2));
  return [
    { x: start.x + handle, y: start.y },
    { x: end.x - handle, y: end.y },
  ];
}

export function curveBlocked(
  start: WorkflowPoint,
  control1: WorkflowPoint,
  control2: WorkflowPoint,
  end: WorkflowPoint,
  rectangles: RoutingRect[],
): boolean {
  const steps = 96;
  let previous = start;
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    const inverse = 1 - t;
    const current = {
      x:
        inverse ** 3 * start.x +
        3 * inverse ** 2 * t * control1.x +
        3 * inverse * t ** 2 * control2.x +
        t ** 3 * end.x,
      y:
        inverse ** 3 * start.y +
        3 * inverse ** 2 * t * control1.y +
        3 * inverse * t ** 2 * control2.y +
        t ** 3 * end.y,
    };
    const intersectsObstacle = rectangles.some((rect) => {
      const left = rect.x - margin;
      const right = rect.x + rect.width + margin;
      const top = rect.y - margin;
      const bottom = rect.y + rect.height + margin;
      let enter = 0;
      let leave = 1;
      const axes = [
        [previous.x, current.x - previous.x, left, right],
        [previous.y, current.y - previous.y, top, bottom],
      ] as const;
      for (const [origin, delta, minimum, maximum] of axes) {
        if (delta === 0) {
          if (origin < minimum || origin > maximum) return false;
          continue;
        }
        const first = (minimum - origin) / delta;
        const second = (maximum - origin) / delta;
        enter = Math.max(enter, Math.min(first, second));
        leave = Math.min(leave, Math.max(first, second));
        if (enter > leave) return false;
      }
      return true;
    });
    if (intersectsObstacle) return true;
    previous = current;
  }
  return false;
}

/** Find a short orthogonal route around the other nodes, with a small cost for each turn. */
export function routeWorkflowEdge(
  start: WorkflowPoint,
  end: WorkflowPoint,
  obstacles: RoutingRect[],
  endpoints: RoutingRect[] = [],
): WorkflowPoint[] {
  if (start.x < end.x) {
    if (start.y === end.y && !blocked(start, end, obstacles)) return [start, end];
    const [control1, control2] = defaultBezierControlPoints(start, end);
    if (!curveBlocked(start, control1, control2, end, obstacles)) return [start, end];
  }

  const from = { x: start.x + stub, y: start.y };
  const to = { x: end.x - stub, y: end.y };
  const relevant = [...obstacles, ...endpoints].filter(
    (rect) =>
      rect.x < Math.max(start.x, end.x) + 250 &&
      rect.x + rect.width > Math.min(start.x, end.x) - 250 &&
      rect.y < Math.max(start.y, end.y) + 250 &&
      rect.y + rect.height > Math.min(start.y, end.y) - 250,
  );
  const middle = (from.x + to.x) / 2;
  const xs = [
    ...new Set([
      from.x,
      to.x,
      middle,
      ...relevant.flatMap((rect) => [rect.x - margin - 4, rect.x + rect.width + margin + 4]),
    ]),
  ].sort((a, b) => a - b);
  const ys = [
    ...new Set([
      from.y,
      to.y,
      ...relevant.flatMap((rect) => [rect.y - margin - 4, rect.y + rect.height + margin + 4]),
    ]),
  ].sort((a, b) => a - b);
  const startX = xs.indexOf(from.x),
    startY = ys.indexOf(from.y);
  const targetX = xs.indexOf(to.x),
    targetY = ys.indexOf(to.y);
  type State = { x: number; y: number; direction: number; cost: number; previous?: State };
  const queue: State[] = [{ x: startX, y: startY, direction: 0, cost: 0 }];
  const best = new Map<string, number>();
  let finish: State | undefined;
  while (queue.length) {
    queue.sort((a, b) => b.cost - a.cost);
    const current = queue.pop()!;
    const key = `${current.x}:${current.y}:${current.direction}`;
    if ((best.get(key) ?? Infinity) <= current.cost) continue;
    best.set(key, current.cost);
    if (current.x === targetX && current.y === targetY) {
      finish = current;
      break;
    }
    for (const [dx, dy, direction] of [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 2],
      [0, -1, 2],
    ] as const) {
      const x = current.x + dx,
        y = current.y + dy;
      if (x < 0 || y < 0 || x >= xs.length || y >= ys.length) continue;
      const a = { x: xs[current.x]!, y: ys[current.y]! };
      const b = { x: xs[x]!, y: ys[y]! };
      if (blocked(a, b, relevant)) continue;
      const cost =
        current.cost +
        Math.abs(a.x - b.x) +
        Math.abs(a.y - b.y) +
        (current.direction && current.direction !== direction ? 34 : 0);
      if (cost >= (best.get(`${x}:${y}:${direction}`) ?? Infinity)) continue;
      queue.push({ x, y, direction, cost, previous: current });
    }
  }
  if (!finish)
    return simplifyRoute([start, from, { x: middle, y: from.y }, { x: middle, y: to.y }, to, end]);
  const middlePoints: WorkflowPoint[] = [];
  for (let state: State | undefined = finish; state; state = state.previous)
    middlePoints.unshift({ x: xs[state.x]!, y: ys[state.y]! });
  return simplifyRoute([start, ...middlePoints, end]);
}

export function routeThroughWaypoints(
  start: WorkflowPoint,
  end: WorkflowPoint,
  waypoints: WorkflowPoint[],
): WorkflowPoint[] {
  const anchors = [start, ...waypoints, end];
  const points: WorkflowPoint[] = [start];
  for (let index = 1; index < anchors.length; index++) {
    const previous = points[points.length - 1]!;
    const next = anchors[index]!;
    if (previous.x !== next.x && previous.y !== next.y) points.push({ x: next.x, y: previous.y });
    points.push(next);
  }
  return simplifyRoute(points);
}

export function legacyWaypointRoute(
  start: WorkflowPoint,
  end: WorkflowPoint,
  waypoint: WorkflowPoint,
): WorkflowPoint[] {
  return simplifyRoute([
    start,
    { x: waypoint.x, y: start.y },
    waypoint,
    { x: end.x, y: waypoint.y },
    end,
  ]);
}

export function routePath(
  points: WorkflowPoint[],
  bezierControlPoints?: [WorkflowPoint, WorkflowPoint],
): string {
  if (!points.length) return "";
  if (points.length === 2) {
    const start = points[0]!;
    const end = points[1]!;
    if (start.x >= end.x || start.y === end.y)
      return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
    const [control1, control2] =
      bezierControlPoints ?? defaultBezierControlPoints(start, end);
    return `M ${start.x} ${start.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${end.x} ${end.y}`;
  }
  let path = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let index = 1; index < points.length; index++) {
    const current = points[index]!;
    const next = points[index + 1];
    if (!next) {
      path += ` L ${current.x} ${current.y}`;
      continue;
    }
    const previous = points[index - 1]!;
    const incoming = Math.hypot(current.x - previous.x, current.y - previous.y);
    const outgoing = Math.hypot(next.x - current.x, next.y - current.y);
    const radius = Math.min(28, incoming / 2, outgoing / 2);
    const before = {
      x: current.x + ((previous.x - current.x) / incoming) * radius,
      y: current.y + ((previous.y - current.y) / incoming) * radius,
    };
    const after = {
      x: current.x + ((next.x - current.x) / outgoing) * radius,
      y: current.y + ((next.y - current.y) / outgoing) * radius,
    };
    path += ` L ${before.x} ${before.y} Q ${current.x} ${current.y} ${after.x} ${after.y}`;
  }
  return path;
}
