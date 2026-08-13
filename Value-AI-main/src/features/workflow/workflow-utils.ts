import type { WorkflowDefinition, WorkflowPayload, WorkflowValidationResult } from "./types";

export function validateWorkflow(workflow: WorkflowDefinition): WorkflowValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nodeIds = new Set(workflow.nodes.map((node) => node.id));
  const edgeIds = new Set<string>();

  if (workflow.nodes.length === 0) errors.push("Add at least one node to the workflow.");

  for (const node of workflow.nodes) {
    const missing = node.data.requiredConfiguration.filter((key) => {
      const value = node.data.configuration[key];
      return value === undefined || value === null || value === "";
    });
    if (missing.length) {
      errors.push(`${node.data.label} is missing required configuration: ${missing.join(", ")}.`);
    }
  }

  for (const edge of workflow.edges) {
    if (edgeIds.has(edge.id)) errors.push(`Duplicate edge identifier: ${edge.id}.`);
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source)) errors.push(`Edge ${edge.id} has an invalid source node.`);
    if (!nodeIds.has(edge.target)) errors.push(`Edge ${edge.id} has an invalid target node.`);
    if (edge.source === edge.target)
      errors.push(`Edge ${edge.id} cannot connect a node to itself.`);
  }

  if (workflow.nodes.length > 1) {
    const connectedIds = new Set(workflow.edges.flatMap((edge) => [edge.source, edge.target]));
    const disconnected = workflow.nodes.filter((node) => !connectedIds.has(node.id));
    if (disconnected.length) {
      warnings.push(
        `Disconnected nodes: ${disconnected.map((node) => node.data.label).join(", ")}.`,
      );
    }
  }

  if (workflow.nodes.length === 1)
    warnings.push("The workflow contains one node and no relationships.");

  return { valid: errors.length === 0, errors, warnings };
}

export function serializeWorkflow(workflow: WorkflowDefinition): WorkflowPayload {
  return {
    workflowId: workflow.id,
    name: workflow.name,
    version: workflow.version,
    nodes: workflow.nodes.map((node) => ({
      id: node.id,
      type: node.data.technicalType,
      label: node.data.label,
      category: node.data.category,
      plane: node.data.plane,
      configuration: node.data.configuration,
      position: { x: node.position.x, y: node.position.y },
    })),
    edges: workflow.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
      ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
    })),
  };
}
