import type { WorkflowEdge, WorkflowNode } from "./types";

const columnGap = 310;
const rowGap = 126;
const nodeWidth = 176;
const nodeHeight = 70;

/** Arrange the graph by dependency, keeping pinned nodes at their current positions. */
export function tidyWorkflow(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowNode[] {
  if (!nodes.length) return nodes;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const incoming = new Map(nodes.map((node) => [node.id, [] as string[]]));
  const outgoing = new Map(nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of edges) {
    if (!byId.has(edge.source) || !byId.has(edge.target)) continue;
    incoming.get(edge.target)!.push(edge.source);
    outgoing.get(edge.source)!.push(edge.target);
  }
  const rank = new Map<string, number>();
  const remaining = new Map(nodes.map((node) => [node.id, incoming.get(node.id)!.length]));
  const queue = nodes.filter((node) => remaining.get(node.id) === 0).map((node) => node.id);
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]!;
    for (const target of outgoing.get(id) ?? []) {
      rank.set(target, Math.max(rank.get(target) ?? 0, (rank.get(id) ?? 0) + 1));
      remaining.set(target, remaining.get(target)! - 1);
      if (remaining.get(target) === 0) queue.push(target);
    }
  }
  // Cyclic or disconnected nodes keep a stable placement in the first column.
  for (const node of nodes) if (!rank.has(node.id)) rank.set(node.id, 0);
  const columns = new Map<number, WorkflowNode[]>();
  for (const node of nodes)
    columns.set(rank.get(node.id)!, [...(columns.get(rank.get(node.id)!) ?? []), node]);
  const placement = new Map<string, { x: number; y: number }>();
  const occupied = nodes
    .filter((node) => node.data.layoutPinned)
    .map((node) => ({
      x: node.position.x,
      y: node.position.y,
      width: node.measured?.width ?? node.width ?? nodeWidth,
      height: node.measured?.height ?? node.height ?? nodeHeight,
    }));
  for (const [column, group] of [...columns].sort((a, b) => a[0] - b[0])) {
    group.sort((a, b) => {
      const barycenter = (node: WorkflowNode) => {
        const parents = incoming
          .get(node.id)!
          .map((id) => placement.get(id)?.y)
          .filter((value): value is number => value !== undefined);
        return parents.length
          ? parents.reduce((sum, value) => sum + value, 0) / parents.length
          : node.position.y;
      };
      return (
        barycenter(a) - barycenter(b) || a.position.y - b.position.y || a.id.localeCompare(b.id)
      );
    });
    const parentX = group.flatMap((node) =>
      incoming.get(node.id)!.flatMap((id) => {
        const parent = placement.get(id);
        return parent ? [parent.x + columnGap] : [];
      }),
    );
    const x = Math.max(120 + column * columnGap, ...parentX);
    const movable = group.filter((node) => !node.data.layoutPinned);
    const midpoint = movable.length
      ? movable.reduce((sum, node) => sum + node.position.y, 0) / movable.length
      : 180;
    let y = Math.max(100, midpoint - ((movable.length - 1) * rowGap) / 2);
    for (const node of group) {
      if (node.data.layoutPinned) {
        placement.set(node.id, node.position);
        continue;
      }
      while (
        occupied.some(
          (rect) =>
            x < rect.x + rect.width + 34 &&
            x + nodeWidth + 34 > rect.x &&
            y < rect.y + rect.height + 36 &&
            y + nodeHeight + 36 > rect.y,
        )
      )
        y += rowGap;
      placement.set(node.id, { x, y });
      occupied.push({ x, y, width: nodeWidth, height: nodeHeight });
      y += rowGap;
    }
  }
  return nodes.map((node) =>
    node.data.layoutPinned ? node : { ...node, position: placement.get(node.id) ?? node.position },
  );
}
