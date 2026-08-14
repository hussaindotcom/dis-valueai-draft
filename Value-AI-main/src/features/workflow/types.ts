import type { Edge, Node } from "@xyflow/react";

export type WorkflowPlane =
  | "Value AI"
  | "Dev Plane"
  | "Integration Plane"
  | "Resource Plane"
  | "Security Plane"
  | "Observability Plane";

export const templatePlanes = [
  "Integration Plane",
  "Dev Plane",
  "Security Plane",
  "Observability Plane",
  "Resource Plane",
] as const;

export type TemplatePlane = (typeof templatePlanes)[number];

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
  | "branch"
  | "repository"
  | "environment"
  | "region"
  | "namespace"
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
  buttonOnly?: boolean;
  heading?: boolean;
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
  configurationStatus: "configured" | "unconfigured";
  inputs: string[];
  outputs: string[];
};

export type WorkflowNode = Node<WorkflowNodeData, "configuredWorkflowNode">;
export type WorkflowEdge = Edge;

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
  configurationStatus: "configured" | "unconfigured";
  config: WorkflowNodeConfiguration;
  position: { x: number; y: number };
};

export type SerializedWorkflowEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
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
  templateId: string;
  plane: TemplatePlane;
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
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
