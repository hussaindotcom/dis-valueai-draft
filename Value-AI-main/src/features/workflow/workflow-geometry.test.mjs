import assert from "node:assert/strict";
import { routeWorkflowEdge, routeThroughWaypoints } from "./edge-routing.ts";
import { tidyWorkflow } from "./workflow-layout.ts";

const straight = routeWorkflowEdge({ x: 0, y: 40 }, { x: 300, y: 40 }, []);
assert.deepEqual(straight, [
  { x: 0, y: 40 },
  { x: 300, y: 40 },
]);

const obstacle = { x: 100, y: 0, width: 80, height: 80 };
const around = routeWorkflowEdge({ x: 0, y: 40 }, { x: 300, y: 40 }, [obstacle]);
assert.ok(around.length > 2, "a node in the way must produce a detour");
for (let index = 0; index < around.length - 1; index++) {
  const a = around[index],
    b = around[index + 1];
  assert.ok(a.x === b.x || a.y === b.y, "all routed segments are orthogonal");
  assert.ok(
    !(a.y === b.y && a.y > -18 && a.y < 98 && Math.min(a.x, b.x) < 198 && Math.max(a.x, b.x) > 82),
    "no segment crosses the node",
  );
}

const backward = routeWorkflowEdge(
  { x: 576, y: 235 },
  { x: 120, y: 35 },
  [],
  [
    { x: 400, y: 200, width: 176, height: 70 },
    { x: 120, y: 0, width: 176, height: 70 },
  ],
);
assert.ok(backward[1].x > 576, "the route leaves the source on its right side");
assert.ok(backward.at(-2).x < 120, "the route approaches the target from its left side");

assert.deepEqual(routeThroughWaypoints({ x: 0, y: 0 }, { x: 100, y: 0 }, [{ x: 50, y: 30 }]), [
  { x: 0, y: 0 },
  { x: 50, y: 0 },
  { x: 50, y: 30 },
  { x: 100, y: 30 },
  { x: 100, y: 0 },
]);

function node(id, x, y, layoutPinned = false) {
  return { id, position: { x, y }, data: { layoutPinned } };
}
const original = [node("a", 400, 200, true), node("b", 100, 200), node("c", 100, 210)];
const tidy = tidyWorkflow(original, [
  { source: "a", target: "b" },
  { source: "a", target: "c" },
]);
assert.deepEqual(tidy[0].position, original[0].position, "pinned nodes stay in place");
assert.ok(tidy[1].position.x > original[0].position.x, "dependent nodes move to a later column");
assert.ok(Math.abs(tidy[1].position.y - tidy[2].position.y) >= 126, "sibling nodes do not overlap");
console.log("Workflow routing and layout checks passed.");
