import type { Edge, Node } from "@xyflow/react";

export type WorkflowPlane =
  "Dev Plane" | "Integration Plane" | "Resource Plane" | "Security Plane" | "Observability Plane";

export type ParameterType =
  | "text"
  | "url"
  | "number"
  | "select"
  | "multi-select"
  | "boolean"
  | "textarea"
  | "credential-reference"
  | "secret-reference"
  | "secret"
  | "branch"
  | "repository"
  | "environment"
  | "region"
  | "namespace"
  | "json-object"
  | "json-array"
  | "key-value";

export type ParameterOption = { label: string; value: string };

export type ParameterDefinition = {
  id: string;
  label: string;
  type: ParameterType;
  required?: boolean;
  description?: string;
  placeholder?: string;
  defaultValue?: WorkflowConfigurationValue;
  options?: ParameterOption[];
  icon: string;
};

export type WorkflowConfigurationValue =
  string | number | boolean | string[] | Record<string, string> | null;

export type WorkflowNodeConfiguration = Record<string, WorkflowConfigurationValue>;

export type ProviderNodeDefinition = {
  id: string;
  label: string;
  categoryId: string;
  categoryLabel: string;
  plane: WorkflowPlane;
  description: string;
  icon: string;
  logoPath?: string;
  logoUrl?: string;
  keywords: string[];
  nodeType: string;
  parameters: ParameterDefinition[];
  inputs: string[];
  outputs: string[];
  outputTypes?: Record<string, string>;
  discovered?: boolean;
  lifecycle?: "experimental" | "stable" | "deprecated" | "retired";
  availability?: "available" | "degraded" | "unavailable" | "unknown";
  availabilityReason?: string;
  policyStatus?: "auto_enabled" | "pending_review" | "enabled" | "disabled";
  capabilityVersion?: string;
  schemaDigest?: string;
  capabilityDigest?: string;
  riskLevel?: "low" | "medium" | "high" | "critical";
  approvalRequired?: boolean;
  runtime?: {
    executor: "demo" | "platform" | "agent" | "approval" | "catalog" | "capability";
    agent?: "scm" | "cloud" | "kubernetes";
    action?: string;
    kind: "trigger" | "action" | "policy" | "approval" | "monitor" | "catalog";
    provider: "valueai" | "bitbucket" | "aws" | "openshift" | "catalog" | "valueops";
    connectionId?: string;
    capabilityId?: string;
    capabilityVersion?: string;
    capabilityDigest?: string;
  };
};

export type OrchestratorCategoryDefinition = {
  id: string;
  label: string;
  description: string;
  icon: string;
  keywords: string[];
  plane: WorkflowPlane;
  providers: ProviderNodeDefinition[];
};

export type CatalogBranch = {
  id: string;
  label: string;
  icon?: string;
  flattenCategories?: boolean;
  children?: CatalogBranch[];
  categories?: OrchestratorCategoryDefinition[];
};

export type WorkflowNodeData = {
  providerId: string;
  providerLabel: string;
  categoryId: string;
  categoryLabel: string;
  nodeType: string;
  plane: WorkflowPlane;
  description: string;
  icon: string;
  logoPath?: string;
  logoUrl?: string;
  config: WorkflowNodeConfiguration;
  inputBindings?: Record<string, { sourceNode: string; sourcePath: string }>;
  configurationStatus: "configured" | "unconfigured";
  inputs: string[];
  outputs: string[];
  /** Canvas-only presentation state, derived from the current edge list. */
  isConnected?: boolean;
  /** True only after this node has handed its tracer into an outgoing edge. */
  hasOutgoingConnection?: boolean;
  /** Brief canvas-only state while the perimeter glow hands off to a new edge. */
  isTransferringGlow?: boolean;
  isLocked?: boolean;
  layoutPinned?: boolean;
  runStatus?: "pending" | "running" | "succeeded" | "failed";
};

export type WorkflowNode = Node<WorkflowNodeData, "configuredWorkflowNode">;
export type WorkflowPoint = { x: number; y: number };
export type WorkflowBezierControlPoints = [WorkflowPoint, WorkflowPoint];
export type WorkflowEdge = Edge<
  {
    waypoint?: WorkflowPoint;
    waypoints?: WorkflowPoint[];
    bezierControlPoints?: WorkflowBezierControlPoints;
  },
  "editable"
>;

export type WorkflowDefinition = {
  id: string;
  name: string;
  version: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  hasUnsavedDraft: boolean;
};

export type SerializedWorkflowNode = {
  id: string;
  providerId: string;
  providerType: string;
  label: string;
  category: string;
  categoryLabel: string;
  plane: WorkflowPlane;
  configurationStatus: "configured" | "unconfigured";
  config: WorkflowNodeConfiguration;
  inputBindings?: Record<string, { sourceNode: string; sourcePath: string }>;
  position: { x: number; y: number };
  layoutPinned?: boolean;
};

export type SerializedWorkflowEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  waypoint?: { x: number; y: number };
  waypoints?: WorkflowPoint[];
  bezierControlPoints?: WorkflowBezierControlPoints;
};

export type WorkflowPayload = {
  workflow: {
    id: string;
    name: string;
    version: string;
    nodes: SerializedWorkflowNode[];
    edges: SerializedWorkflowEdge[];
  };
};

export type SavedWorkflow = WorkflowPayload & {
  status: "draft" | "published";
  savedAt: string;
};

export type DraftConfiguration = {
  mode: "create" | "edit";
  providerId: string;
  values: WorkflowNodeConfiguration;
  editingNodeId?: string;
};

export type WorkflowValidationIssue = {
  message: string;
  nodeId?: string;
};

export type WorkflowValidationResult = {
  valid: boolean;
  errors: WorkflowValidationIssue[];
  warnings: WorkflowValidationIssue[];
};
