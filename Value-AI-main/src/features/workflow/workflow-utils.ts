import { findProvider } from "./catalog";
import { sanitizeConfiguration, validateProviderConfiguration } from "./parameter-utils";
import type { WorkflowDefinition, WorkflowPayload, WorkflowValidationResult } from "./types";

export type PlatformWorkflowDefinition = {
  summary: string;
  edges?: WorkflowPayload["workflow"]["edges"];
  nodes: Array<{
    key: string;
    provider_id?: string;
    label: string;
    executor: "demo" | "platform" | "agent" | "approval" | "catalog" | "capability";
    depends_on: string[];
    kind: "trigger" | "action" | "policy" | "approval" | "monitor" | "catalog";
    provider: "valueai" | "bitbucket" | "aws" | "openshift" | "catalog" | "valueops";
    agent?: "scm" | "cloud" | "kubernetes";
    action?: string;
    connection_id?: string;
    capability_id?: string;
    capability_version?: string;
    capability_digest?: string;
    input_bindings?: Array<{
      edgeId: string;
      sourceNode: string;
      sourcePath: string;
      targetPath: string;
    }>;
    description?: string;
    parameters?: Record<string, unknown>;
    input_keys?: string[];
    output_keys?: string[];
    approval_summary?: string;
    position: { x: number; y: number };
  }>;
};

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
    if (!provider.runtime) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} is not supported by the execution runtime. Choose an available action from the relevant domain section.`,
      });
      continue;
    }
    if (provider.nodeType !== node.data.nodeType) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} has an invalid provider type.`,
      });
    }
    const boundInputs = new Set([
      ...Object.entries(node.data.inputBindings ?? {})
        .filter(([, binding]) =>
          workflow.edges.some(
            (edge) => edge.source === binding.sourceNode && edge.target === node.id,
          ),
        )
        .map(([target]) => target),
      ...workflow.edges
        .filter((edge) => edge.target === node.id)
        .flatMap((edge) => {
          const source = workflow.nodes.find((candidate) => candidate.id === edge.source);
          const sourceProvider = source ? findProvider(source.data.providerId) : undefined;
          if (!sourceProvider) return [];
          const sourcePath =
            edge.sourceHandle && edge.sourceHandle !== "output"
              ? edge.sourceHandle
              : sourceProvider.outputs.find((output) => provider.inputs.includes(output));
          const targetPath =
            edge.targetHandle && edge.targetHandle !== "input"
              ? edge.targetHandle
              : provider.inputs.find((input) => input === sourcePath);
          return targetPath ? [targetPath] : [];
        }),
    ]);
    for (const [target, binding] of Object.entries(node.data.inputBindings ?? {})) {
      if (
        !workflow.edges.some(
          (edge) => edge.source === binding.sourceNode && edge.target === node.id,
        )
      ) {
        errors.push({
          nodeId: node.id,
          message: `${node.data.providerLabel}: ${target} is bound to a disconnected step.`,
        });
      }
    }
    const fieldErrors = validateProviderConfiguration(provider, node.data.config, boundInputs);
    for (const message of Object.values(fieldErrors)) {
      errors.push({ nodeId: node.id, message: `${node.data.providerLabel}: ${message}` });
    }
  }

  for (const edge of workflow.edges) {
    if (edgeIds.has(edge.id)) errors.push({ message: `Duplicate edge identifier: ${edge.id}.` });
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source))
      errors.push({
        message: `Edge ${edge.id} references missing source node ${edge.source}.`,
      });
    if (!nodeIds.has(edge.target))
      errors.push({
        message: `Edge ${edge.id} references missing target node ${edge.target}.`,
      });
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

  const dependencies = new Map(workflow.nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of workflow.edges) dependencies.get(edge.target)?.push(edge.source);
  const nodeById = new Map(workflow.nodes.map((node) => [node.id, node]));
  const ancestors = (nodeId: string) => {
    const result = new Set<string>();
    const pending = [...(dependencies.get(nodeId) ?? [])];
    while (pending.length) {
      const dependency = pending.pop();
      if (!dependency || result.has(dependency)) continue;
      result.add(dependency);
      pending.push(...(dependencies.get(dependency) ?? []));
    }
    return result;
  };
  const guardedActions = new Set([
    "prepare_container_pull_request",
    "apply_delivery_resources",
    "apply_managed_database",
    "apply_two_tier_stack",
  ]);
  const requiredAncestorAction = new Map([
    ["prepare_container_pull_request", "plan_container_delivery"],
    ["wait_for_pipeline", "prepare_container_pull_request"],
    ["apply_delivery_resources", "plan_container_delivery"],
    ["apply_managed_database", "plan_managed_database"],
    ["get_managed_database_status", "apply_managed_database"],
    ["apply_two_tier_stack", "plan_two_tier_stack"],
    ["get_two_tier_stack_status", "apply_two_tier_stack"],
    ["register_component", "inspect_repository"],
  ]);
  for (const node of workflow.nodes) {
    const provider = findProvider(node.data.providerId);
    const action = provider?.runtime?.action;
    if (!action) continue;
    const ancestorIds = [...ancestors(node.id)];
    const requiredAction = requiredAncestorAction.get(action);
    if (
      requiredAction &&
      !ancestorIds.some(
        (nodeId) =>
          findProvider(nodeById.get(nodeId)?.data.providerId ?? "")?.runtime?.action ===
          requiredAction,
      )
    ) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} requires an upstream ${requiredAction} action.`,
      });
    }
    if (!guardedActions.has(action)) continue;
    const hasApproval = ancestorIds.some(
      (nodeId) => nodeById.get(nodeId)?.data.providerId === "orchestra_approval",
    );
    if (!hasApproval) {
      errors.push({
        nodeId: node.id,
        message: `${node.data.providerLabel} changes an external system and requires an upstream Human approval node.`,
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
          ...(node.data.inputBindings ? { inputBindings: node.data.inputBindings } : {}),
          position: { x: node.position.x, y: node.position.y },
          ...(node.data.layoutPinned ? { layoutPinned: true } : {}),
        };
      }),
      edges: workflow.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        ...(edge.sourceHandle ? { sourceHandle: edge.sourceHandle } : {}),
        ...(edge.targetHandle ? { targetHandle: edge.targetHandle } : {}),
        ...(edge.data?.waypoint ? { waypoint: edge.data.waypoint } : {}),
        ...(edge.data?.waypoints ? { waypoints: edge.data.waypoints } : {}),
        ...(edge.data?.bezierControlPoints
          ? { bezierControlPoints: edge.data.bezierControlPoints }
          : {}),
      })),
    },
  };
}

export function toPlatformDefinition(payload: WorkflowPayload): PlatformWorkflowDefinition {
  const incoming = new Map(payload.workflow.nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of payload.workflow.edges) incoming.get(edge.target)?.push(edge.source);
  const serializedById = new Map(payload.workflow.nodes.map((node) => [node.id, node]));

  return {
    summary: payload.workflow.name,
    edges: payload.workflow.edges,
    nodes: payload.workflow.nodes.map((node) => {
      const provider = findProvider(node.providerId);
      if (!provider?.runtime) {
        throw new Error(`${node.label} does not have an executable Orchestra contract.`);
      }
      const { nodeName: _nodeName, approval_summary, ...configuredParameters } = node.config;
      const parameters = Object.fromEntries(
        Object.entries(configuredParameters)
          .filter(([, value]) => value !== null && value !== "")
          .map(([key, value]) => {
            const parameter = provider.parameters.find((item) => item.id === key);
            return [
              key,
              (parameter?.type === "json-object" || parameter?.type === "json-array") &&
              typeof value === "string"
                ? (JSON.parse(value) as Record<string, unknown> | unknown[])
                : value,
            ];
          }),
      );
      const inputBindings = payload.workflow.edges
        .filter((edge) => edge.target === node.id)
        .flatMap((edge) => {
          const sourceNode = serializedById.get(edge.source);
          const sourceProvider = sourceNode ? findProvider(sourceNode.providerId) : undefined;
          const scoreProvisioningSource =
            sourceProvider?.id === "orchestra_monitor_platform_provisioning";
          if (
            provider.runtime?.executor !== "capability" ||
            (sourceProvider?.runtime?.executor !== "capability" && !scoreProvisioningSource)
          ) {
            return [];
          }
          const sourcePath =
            edge.sourceHandle && edge.sourceHandle !== "output"
              ? edge.sourceHandle
              : sourceProvider.outputs.find((output) => provider.inputs.includes(output));
          const targetPath =
            edge.targetHandle && edge.targetHandle !== "input"
              ? edge.targetHandle
              : provider.inputs.find((input) => input === sourcePath);
          if (!sourcePath || !targetPath) return [];
          return [{ edgeId: edge.id, sourceNode: edge.source, sourcePath, targetPath }];
        });
      const explicitBindings = Object.entries(node.inputBindings ?? {}).flatMap(
        ([targetPath, binding]) => {
          const edge = payload.workflow.edges.find(
            (candidate) => candidate.source === binding.sourceNode && candidate.target === node.id,
          );
          return edge
            ? [
                {
                  edgeId: edge.id,
                  sourceNode: binding.sourceNode,
                  sourcePath: binding.sourcePath,
                  targetPath,
                },
              ]
            : [];
        },
      );
      const mergedBindings = [
        ...inputBindings.filter(
          (binding) =>
            !explicitBindings.some((explicit) => explicit.targetPath === binding.targetPath),
        ),
        ...explicitBindings,
      ];
      return {
        key: node.id,
        provider_id: node.providerId,
        label: node.label,
        executor: provider.runtime.executor,
        depends_on: incoming.get(node.id) ?? [],
        kind: provider.runtime.kind,
        provider: provider.runtime.provider,
        ...(provider.runtime.agent ? { agent: provider.runtime.agent } : {}),
        ...(provider.runtime.action ? { action: provider.runtime.action } : {}),
        ...(provider.runtime.connectionId ? { connection_id: provider.runtime.connectionId } : {}),
        ...(provider.runtime.capabilityId ? { capability_id: provider.runtime.capabilityId } : {}),
        ...(provider.runtime.capabilityVersion
          ? { capability_version: provider.runtime.capabilityVersion }
          : {}),
        ...(provider.runtime.capabilityDigest
          ? { capability_digest: provider.runtime.capabilityDigest }
          : {}),
        ...(mergedBindings.length ? { input_bindings: mergedBindings } : {}),
        description: provider.description,
        ...(Object.keys(parameters).length ? { parameters } : {}),
        input_keys: Object.keys(parameters),
        output_keys: provider.outputs,
        ...(typeof approval_summary === "string" && approval_summary ? { approval_summary } : {}),
        position: node.position,
        ...(node.layoutPinned ? { layout_pinned: true } : {}),
      };
    }),
  };
}
