import { findProvider } from "./catalog";
import { sanitizeConfiguration, validateProviderConfiguration } from "./parameter-utils";
import type { WorkflowDefinition, WorkflowPayload, WorkflowValidationResult } from "./types";

export function validateWorkflow(workflow: WorkflowDefinition): WorkflowValidationResult {
  const errors: WorkflowValidationResult["errors"] = [];
  const warnings: WorkflowValidationResult["warnings"] = [];
  const nodeIds = new Set(workflow.nodes.map((node) => node.id));
  const edgeIds = new Set<string>();
  const relationships = new Set<string>();

  if (workflow.nodes.length === 0) errors.push({ message: "Add at least one configured node." });
  if (workflow.hasUnsavedDraft) {
    errors.push({ message: "Finish or cancel the unsaved node configuration before validation." });
  }

  for (const node of workflow.nodes) {
    if (node.data.configurationStatus !== "configured") {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} is not fully configured.`,
      });
      continue;
    }
    const provider = findProvider(node.data.providerId);
    if (!provider) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} references an unknown provider definition.`,
      });
      continue;
    }
    if (provider.nodeType !== node.data.nodeType) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} has an invalid provider type.`,
      });
    }
    const fieldErrors = validateProviderConfiguration(provider, node.data.config);
    for (const message of Object.values(fieldErrors)) {
      errors.push({ nodeId: node.id, message: `${node.data.providerLabel}: ${message}` });
    }
  }

  for (const edge of workflow.edges) {
    if (edgeIds.has(edge.id)) errors.push({ message: `Duplicate edge identifier: ${edge.id}.` });
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source))
      errors.push({ message: `Edge ${edge.id} has an invalid source node.` });
    if (!nodeIds.has(edge.target))
      errors.push({ message: `Edge ${edge.id} has an invalid target node.` });
    if (edge.source === edge.target)
      errors.push({
        nodeId: edge.source,
        message: `Edge ${edge.id} cannot connect a node to itself.`,
      });
    const relationship = `${edge.source}:${edge.sourceHandle ?? ""}->${edge.target}:${edge.targetHandle ?? ""}`;
    if (relationships.has(relationship))
      errors.push({ message: `Duplicate connection from ${edge.source} to ${edge.target}.` });
    relationships.add(relationship);
  }

  if (workflow.nodes.length > 1) {
    const adjacency = new Map(workflow.nodes.map((node) => [node.id, new Set<string>()]));
    for (const edge of workflow.edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
      adjacency.get(edge.source)?.add(edge.target);
      adjacency.get(edge.target)?.add(edge.source);
    }
    const visited = new Set<string>();
    const firstNode = workflow.nodes[0];
    const pending = firstNode ? [firstNode.id] : [];
    while (pending.length) {
      const nodeId = pending.pop();
      if (!nodeId || visited.has(nodeId)) continue;
      visited.add(nodeId);
      for (const neighbor of adjacency.get(nodeId) ?? []) pending.push(neighbor);
    }
    const disconnected = workflow.nodes.filter((node) => !visited.has(node.id));
    for (const node of disconnected) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} is disconnected from the workflow chain.`,
      });
    }
  }

  if (workflow.nodes.length === 1) {
    const onlyNode = workflow.nodes[0];
    warnings.push({
      ...(onlyNode ? { nodeId: onlyNode.id } : {}),
      message: "The workflow contains one node and no relationships.",
    });
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function serializeWorkflow(workflow: WorkflowDefinition): WorkflowPayload {
  return {
    workflow: {
      id: workflow.id,
      name: workflow.name,
      version: workflow.version,
      nodes: workflow.nodes.map((node) => {
        const provider = findProvider(node.data.providerId);
        const nodeName = node.data.config["nodeName"];
        return {
          id: node.id,
          providerId: node.data.providerId,
          providerType: node.data.nodeType,
          label: typeof nodeName === "string" && nodeName ? nodeName : node.data.providerLabel,
          category: node.data.categoryId,
          categoryLabel: node.data.categoryLabel,
          plane: node.data.plane,
          configurationStatus: node.data.configurationStatus,
          config: provider ? sanitizeConfiguration(provider, node.data.config) : {},
          position: { x: node.position.x, y: node.position.y },
        };
      }),
      edges: workflow.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
        ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
      })),
    },
  };
}
