import type { Edge, Node } from "@xyflow/react";

export type WorkflowPlane =
  | "Value AI"
  | "Dev Plane"
  | "Integration Plane"
  | "Resource Plane"
  | "Security Plane"
  | "Observability Plane";

export type WorkflowExecutionState = "idle" | "queued" | "running" | "succeeded" | "failed";

export type WorkflowNodeConfiguration = Record<string, string | number | boolean | null>;

export type WorkflowNodeData = {
  label: string;
  technicalType: string;
  category: string;
  plane: WorkflowPlane;
  description: string;
  icon: string;
  keywords: string[];
  configuration: WorkflowNodeConfiguration;
  requiredConfiguration: string[];
  credentialsRef?: string;
  inputs: string[];
  outputs: string[];
  executionState: WorkflowExecutionState;
  officialLogoPath?: string;
};

export type WorkflowNode = Node<WorkflowNodeData, "workflow">;
export type WorkflowEdge = Edge;

export type WorkflowDefinition = {
  id: string;
  name: string;
  version: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

export type SerializedWorkflowNode = {
  id: string;
  type: string;
  label: string;
  category: string;
  plane: WorkflowPlane;
  configuration: WorkflowNodeConfiguration;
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
  workflowId: string;
  name: string;
  version: string;
  nodes: SerializedWorkflowNode[];
  edges: SerializedWorkflowEdge[];
};

export type CatalogNode = Omit<
  WorkflowNodeData,
  "configuration" | "executionState" | "inputs" | "outputs"
> & {
  inputs?: string[];
  outputs?: string[];
  defaultConfiguration?: WorkflowNodeConfiguration;
};

export type CatalogBranch = {
  id: string;
  label: string;
  icon?: string;
  children?: CatalogBranch[];
  nodes?: CatalogNode[];
};

export type WorkflowValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};
