import keycloak from "@/auth/keycloak";
const configuredUrl = import.meta.env["VITE_PLATFORM_API_URL"] as string | undefined;
export const platformApiUrl = (configuredUrl || "/api/v1").replace(/\/$/, "");
const authApiUrl = platformApiUrl.replace(/\/v1$/, "");

export type AuthenticatedUser = {
  email?: string | null;
  username?: string | null;
  name?: string | null;
  full_name?: string | null;
  fullName?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  given_name?: string | null;
  family_name?: string | null;
  roles?: string[];
};

export type InputProperty = {
  type: "string" | "boolean";
  title: string;
  default?: string | boolean;
  enum?: string[];
};

export type GoldenPath = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  version: string;
  input_schema: {
    required?: string[];
    properties: Record<string, InputProperty>;
  };
  workflow_definition: {
    summary: string;
    deployment_preview?: {
      target: string;
      changes: { operation: string; type: string; name: string }[];
      warnings: string[];
    };
    source_golden_path?: string;
    source_golden_path_version?: string;
    golden_path?: string;
    golden_path_version?: string;
    nodes: GoldenPathNode[];
    edges?: Array<{
      id: string;
      source: string;
      target: string;
      sourceHandle?: string;
      targetHandle?: string;
      waypoint?: { x: number; y: number };
      waypoints?: Array<{ x: number; y: number }>;
    }>;
  };
};

export type GoldenPathNode = {
  key: string;
  provider_id?: string;
  label: string;
  executor: string;
  depends_on: string[];
  input_bindings?: Array<{
    edgeId: string;
    sourceNode: string;
    sourcePath: string;
    targetPath: string;
  }>;
  agent?: string;
  action?: string;
  connection_id?: string;
  capability_id?: string;
  capability_version?: string;
  approval_summary?: string;
  fail_when_input?: string;
  parameters?: Record<string, unknown>;
  kind?: "trigger" | "action" | "policy" | "approval" | "catalog" | "monitor";
  provider?: "valueai" | "bitbucket" | "aws" | "openshift" | "catalog" | "valueops";
  description?: string;
  input_keys?: string[];
  output_keys?: string[];
  position?: { x: number; y: number };
  layout_pinned?: boolean;
};

export type PlatformWorkflow = {
  id: string;
  golden_path_id: string | null;
  name: string;
  slug: string;
  status: "draft" | "published";
  configuration: Record<string, unknown>;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type PlatformWorkflowDraft = {
  workflow: PlatformWorkflow;
  definition: GoldenPath["workflow_definition"];
};

export type PlatformWorkflowVersion = {
  id: string;
  workflow_id: string;
  version: number;
  definition: GoldenPath["workflow_definition"];
  created_at: string;
};

export type NodeRun = {
  id: string;
  node_key: string;
  label: string;
  executor: "demo" | "approval" | "agent" | "catalog" | "capability";
  position: number;
  status: string;
  attempt: number;
  output: Record<string, unknown>;
  input: Record<string, unknown>;
  logs: string;
  error: string | null;
  error_details: Record<string, unknown> | null;
  artifacts: Array<Record<string, unknown>>;
  started_at: string | null;
  finished_at: string | null;
};

export type PlatformRun = {
  id: string;
  workflow_version_id: string;
  status: string;
  execution_mode: "simulated" | "hybrid" | "backstage";
  correlation_id: string;
  inputs: Record<string, unknown>;
  created_by: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  workflow_definition?: GoldenPath["workflow_definition"];
  node_runs: NodeRun[];
  events: Array<{
    id: string;
    sequence: number;
    event_type: string;
    payload: Record<string, unknown>;
    created_at: string;
  }>;
};

export type PlatformApproval = {
  id: string;
  run_id: string;
  node_run_id: string;
  status: "pending" | "approved" | "rejected";
  summary: string;
  requested_at: string;
  decided_at: string | null;
  decided_by: string | null;
  note: string | null;
};

export type SoftwareComponent = {
  id: string;
  slug: string;
  name: string;
  owner: string;
  runtime: string;
  lifecycle: string;
  status: string;
  scm_provider: string;
  repository_workspace: string;
  repository_slug: string;
  repository_url: string;
  last_onboarding_run_id: string;
  evidence: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type PlatformCatalog = {
  resource_types: {
    type: string;
    classes: string[];
    owner: string;
    status: "verified" | "experimental";
    description: string;
    cost_policy: string;
  }[];
  baselines: {
    name: string;
    version: string;
    implementation: string;
    verified: boolean;
  }[];
  workflow_templates: {
    slug: string;
    name: string;
    description: string;
    status: "verified" | "experimental";
  }[];
};

export type DiscoveredCapability = {
  connection_id: string;
  provider_type: string;
  provider_instance_id: string;
  provider_display_name: string;
  provider_environment: string;
  catalog_revision: string;
  catalog_stale: boolean;
  capability_id: string;
  version: string;
  schema_digest: string;
  canonical_operation: string;
  title: string;
  description: string;
  plane: "developer" | "integration" | "resource" | "security" | "observability";
  capability_level: "agentic" | "valueops_observability";
  domain: string;
  category: string;
  kind: "query" | "action" | "trigger" | "monitor" | "policy";
  lifecycle: "experimental" | "stable" | "deprecated" | "retired";
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
  ports: {
    inputs?: Array<{ name: string; semanticType: string }>;
    outputs?: Array<{ name: string; semanticType: string }>;
  };
  semantics: {
    sideEffect?: "read" | "write" | "delete";
    risk?: "low" | "medium" | "high" | "critical";
    [key: string]: unknown;
  };
  execution: {
    enabled?: boolean;
    mode?: string;
    method?: string;
    path?: string;
    [key: string]: unknown;
  };
  required_scopes: string[];
  ui_hints: { icon?: string; keywords?: string[]; [key: string]: unknown };
  availability: "available" | "degraded" | "unavailable" | "unknown";
  availability_reason: string;
  policy_status: "auto_enabled" | "pending_review" | "enabled" | "disabled";
  enabled: boolean;
  checked_at: string | null;
};

export type DiscoveredCapabilityCatalog = {
  revision: string | null;
  generated_at: string;
  items: DiscoveredCapability[];
};

export type EffectiveCapability = {
  capabilityId: string;
  version: string;
  digest: string;
  title: string;
  description: string;
  adapter: string;
  plane:
    "developer" | "integration" | "resource" | "security" | "observability" | "release-management";
  capabilityLevel?: string | null;
  domain?: string | null;
  supportedEnvironments?: string[];
  operationType: "read" | "write" | "delete";
  riskLevel: "low" | "medium" | "high" | "critical";
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  execution?: Record<string, unknown>;
  security?: Record<string, unknown>;
  uiHints: { icon?: string; keywords?: string[]; [key: string]: unknown };
  approvalRequired: boolean;
  availability: "available" | "degraded" | "unavailable" | "unknown";
  lifecycle: "active" | "deprecated" | "retired";
};

export type EffectiveCapabilityCatalog = {
  environment: "development" | "uat" | "production";
  items: EffectiveCapability[];
};

export type CapabilityCandidate = {
  operationType?: string;
  candidateId: string;
  capabilityId: string;
  version: string;
  adapter: string;
  plane: string;
  capabilityLevel?: string | null;
  domain?: string | null;
  riskLevel: string;
  validationStatus: string;
  validationMode?: "MOCK_VALIDATED" | "SCHEMA_ONLY" | null;
  state: string;
  digest: string;
  createdAt: string;
  updatedAt: string;
};

export type CapabilityCandidateDetail = CapabilityCandidate & {
  discoveryRunId: string;
  contract: Record<string, unknown>;
  provenance: Record<string, string | null>;
  validationResults: Array<{
    gate: string;
    passed: boolean;
    error: { code: string; path: string; message: string } | null;
    ruleVersion: string;
    timestamp: string;
  }>;
  previousRevision: { id: string; digest: string; contract: Record<string, unknown> } | null;
  approvalHistory: Array<{
    decision: string;
    approver: string;
    comment: string | null;
    digest: string;
    timestamp: string;
  }>;
};

export type CapabilityOutboxEvent = {
  eventId: string;
  capabilityRef: { id?: string; version?: string; digest?: string };
  status: "pending" | "processing" | "delivered" | "failed";
  attemptCount: number;
  lastError: string | null;
  nextAttemptAt: string | null;
  processedAt: string | null;
  createdAt: string;
};

export type CapabilityOutboxStatus = {
  published?: number;
  events: CapabilityOutboxEvent[];
};

export type CapabilityDiscoveryRun = {
  runId: string;
  adapterId: string;
  sourceType: string;
  sourceRevision: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  manifestDigest: string | null;
  providerConnectionId: string;
  counts: {
    discovered?: number;
    valid?: number;
    invalid?: number;
    total?: number;
    created?: number;
    unchanged?: number;
    unresolvedCount?: number;
    interpretationCount?: number;
    evidenceCount?: number;
    evidence?: Array<{ source: string; digest: string }>;
    unresolved?: Array<{ id?: string; name?: string; reason: string }>;
    interpretation?: {
      promptVersion: string;
      model: string;
      providerSummary: string;
      insights: Array<{
        sourceKey: string;
        sourceDigest: string;
        nodeLabel: string;
        purpose: string;
        inputsSummary: string;
        outputsSummary: string;
        dependencies: string[];
        suggestedPlane: string;
        suggestedLevel: string;
        confidence: string;
        taxonomyMatchesSource: boolean;
      }>;
      usage?: { inputTokens?: number; outputTokens?: number };
    } | null;
  };
  errorSummary: string | null;
  validationErrorCount?: number;
  validationErrors?: string[];
};

export type CapabilityDiscoveryRunPage = {
  items: CapabilityDiscoveryRun[];
  pagination: { limit: number; offset: number; nextOffset: number | null };
};

function platformErrorMessage(body: unknown, status: number) {
  const fallback = `Platform API request failed (${status}).`;
  if (!body || typeof body !== "object") return fallback;

  const payload = body as Record<string, unknown>;
  const detail = payload.detail ?? payload;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail.flatMap((issue) => {
      if (!issue || typeof issue !== "object") return [];
      const item = issue as Record<string, unknown>;
      const message = item.msg ?? item.message;
      const location = Array.isArray(item.loc) ? item.loc.join(".") : undefined;
      return typeof message === "string" ? [`${location ? `${location}: ` : ""}${message}`] : [];
    });
    return messages.length ? messages.join(" ") : fallback;
  }
  if (!detail || typeof detail !== "object") return fallback;

  const record = detail as Record<string, unknown>;
  if (typeof record.message === "string") return record.message;
  const errors = Array.isArray(record.errors) ? record.errors : [];
  const messages = errors.flatMap((issue) => {
    if (!issue || typeof issue !== "object") return [];
    const item = issue as Record<string, unknown>;
    const message = item.message ?? item.msg;
    if (typeof message !== "string") return [];
    const node = typeof item.nodeId === "string" ? `Node ${item.nodeId}: ` : "";
    const code = typeof item.code === "string" ? `${item.code} — ` : "";
    return [`${node}${code}${message}`];
  });
  return messages.length ? messages.join(" ") : fallback;
}

async function request<T>(path: string, init?: RequestInit, baseUrl = platformApiUrl): Promise<T> {
  await keycloak.updateToken(30);

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${keycloak.token}`,
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let detail = `Platform API request failed (${response.status}).`;

    try {
      detail = platformErrorMessage(await response.json(), response.status);
    } catch {
      // Keep the status-based message for non-JSON errors.
    }

    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type ValidationMatch = {
  candidateId: string;
  capabilityId: string;
  title: string;
  description: string;
  provider: string;
  version: string;
  digest: string;
  riskLevel: string;
};
export type ValidationEvidenceCheck = {
  scenario: string;
  status: string;
  check: string;
  details?: string;
};
export type ValidationEvidenceCase = {
  scenario: string;
  status: string;
  input?: unknown;
  expected: string;
  actual: unknown;
  output?: unknown;
};
export type ValidationCapabilityEvidence = {
  candidateId: string;
  capabilityId: string;
  operationType: string | null;
  status: "QUEUED" | "RUNNING" | "PASS" | "FAIL" | "SKIPPED" | "BLOCKED";
  executionModel?: string;
  checks?: ValidationEvidenceCheck[];
  schemas?: {
    input: Record<string, unknown> | null;
    output: Record<string, unknown> | null;
    dialect: string;
    formatChecks: string;
  };
  testInput?: Record<string, unknown>;
  testOutput?: unknown;
  testCases?: ValidationEvidenceCase[];
  cleanupEvidence?: Record<string, unknown> | null;
  operationTestsExecuted?: boolean;
  publicationStatus?: string;
  reason?: string;
};
export type ValidationEvidenceReport = {
  validationMode?: string;
  scope?: string;
  counts?: Record<string, number>;
  capabilities?: ValidationCapabilityEvidence[];
  limitations?: string[] | string;
  executionMode?: string;
  validationScope?: string;
  executionTested?: boolean;
  behaviorTested?: boolean;
  environment?: string;
  scenario?: string;
  steps?: Array<Record<string, unknown>>;
  inputPreviews?: unknown[];
  cleanup?: string;
};
export type ValidationConversationSummary = Pick<
  ValidationConversation,
  "id" | "status" | "mode" | "messages"
>;
export type ValidationConversation = {
  id: string;
  status: string;
  mode: string;
  messages: Array<{ role: "user" | "assistant"; text: string }>;
  matches: ValidationMatch[];
  report: ValidationEvidenceReport | null;
  batch?: {
    discoveryRunId: string;
    validationMode: "MOCK_VALIDATED";
    results: Array<{
      candidateId: string;
      capabilityId: string;
      operationType: string | null;
      status: "QUEUED" | "RUNNING" | "PASS" | "FAIL" | "SKIPPED" | "BLOCKED";
      executionModel?: string;
      checks?: ValidationEvidenceCheck[];
      schemas?: ValidationCapabilityEvidence["schemas"];
      testInput?: Record<string, unknown>;
      testOutput?: unknown;
      testCases?: ValidationEvidenceCase[];
      cleanupEvidence?: Record<string, unknown> | null;
      operationTestsExecuted?: boolean;
      publicationStatus?: string;
      reason?: string;
    }>;
  };
  selection?: ValidationMatch;
  inputRequest?: {
    id: string;
    schema: {
      properties: Record<string, Record<string, unknown>>;
      required: string[];
      $defs?: Record<string, Record<string, unknown>>;
      definitions?: Record<string, Record<string, unknown>>;
    };
  } | null;
};

export const platformApi = {
  searchValidationCapabilities: (prompt: string) =>
    request<ValidationConversation>("/validation-assistant/sessions", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    }),
  listValidationConversations: () =>
    request<{ items: ValidationConversationSummary[] }>("/validation-assistant/sessions"),
  getValidationConversation: (id: string) =>
    request<ValidationConversation>(`/validation-assistant/sessions/${encodeURIComponent(id)}`),
  confirmValidationCapability: (id: string, candidateId: string, expectedDigest: string) =>
    request<ValidationConversation>(
      `/validation-assistant/sessions/${encodeURIComponent(id)}/confirm`,
      { method: "POST", body: JSON.stringify({ candidateId, expectedDigest }) },
    ),
  submitValidationInputs: (id: string, requestId: string, values: Record<string, unknown>) =>
    request<ValidationConversation>(
      `/validation-assistant/sessions/${encodeURIComponent(id)}/inputs`,
      { method: "POST", body: JSON.stringify({ requestId, values }) },
    ),
  getCurrentUser: () => request<AuthenticatedUser>("/auth/me", undefined, authApiUrl),
  listGoldenPaths: () => request<GoldenPath[]>("/golden-paths"),
  getGoldenPath: (slug: string) => request<GoldenPath>(`/golden-paths/${encodeURIComponent(slug)}`),
  duplicateGoldenPath: (slug: string, name: string) =>
    request<PlatformWorkflowDraft>(`/golden-paths/${encodeURIComponent(slug)}/duplicate`, {
      method: "POST",
      body: JSON.stringify({ name, created_by: "platform.user" }),
    }),
  createWorkflow: (
    name: string,
    description: string,
    definition: GoldenPath["workflow_definition"],
  ) =>
    request<PlatformWorkflowDraft>("/workflows", {
      method: "POST",
      body: JSON.stringify({ name, description, definition, created_by: "platform.user" }),
    }),
  instantiate: (slug: string, name: string, configuration: Record<string, unknown>) =>
    request<PlatformWorkflow>(`/golden-paths/${encodeURIComponent(slug)}/instantiate`, {
      method: "POST",
      body: JSON.stringify({ name, configuration, created_by: "platform.user" }),
    }),
  publish: (workflowId: string) =>
    request<{ id: string; version: number }>(
      `/workflows/${encodeURIComponent(workflowId)}/publish`,
      { method: "POST" },
    ),
  getWorkflowDraft: (workflowId: string) =>
    request<PlatformWorkflowDraft>(`/workflows/${encodeURIComponent(workflowId)}/draft`),
  listWorkflowVersions: (workflowId: string) =>
    request<PlatformWorkflowVersion[]>(`/workflows/${encodeURIComponent(workflowId)}/versions`),
  listWorkflows: () => request<PlatformWorkflow[]>("/workflows"),
  updateWorkflowDraft: (
    workflowId: string,
    name: string,
    description: string,
    definition: GoldenPath["workflow_definition"],
  ) =>
    request<PlatformWorkflowDraft>(`/workflows/${encodeURIComponent(workflowId)}/draft`, {
      method: "PUT",
      body: JSON.stringify({ name, description, definition }),
    }),
  deleteWorkflow: (workflowId: string) =>
    request<void>(`/workflows/${encodeURIComponent(workflowId)}`, { method: "DELETE" }),
  startRun: (workflowId: string, inputs: Record<string, unknown> = {}) =>
    request<PlatformRun>(`/workflows/${encodeURIComponent(workflowId)}/runs`, {
      method: "POST",
      body: JSON.stringify({ inputs, created_by: "platform.user" }),
    }),
  listRuns: () => request<PlatformRun[]>("/runs"),
  cancelRun: (runId: string) =>
    request<PlatformRun>(`/runs/${encodeURIComponent(runId)}/cancel`, { method: "POST" }),
  deleteRun: (runId: string) =>
    request<void>(`/runs/${encodeURIComponent(runId)}`, { method: "DELETE" }),
  listComponents: () => request<SoftwareComponent[]>("/components"),
  getCatalog: () => request<PlatformCatalog>("/catalog"),
  listCapabilities: () => request<DiscoveredCapabilityCatalog>("/capabilities"),
  listEffectiveCapabilities: (environment?: "development" | "uat" | "production") =>
    request<EffectiveCapabilityCatalog>(
      environment
        ? `/capabilities/effective?environment=${environment}`
        : "/capabilities/effective",
    ),
  listCapabilityCandidates: () =>
    request<{ items: CapabilityCandidate[] }>("/capability-candidates"),
  listCapabilityDiscoveryRuns: (limit = 10, offset = 0) =>
    request<CapabilityDiscoveryRunPage>(
      `/capability-discovery/runs?limit=${limit}&offset=${offset}`,
    ),
  getCapabilityDiscoveryRun: (runId: string) =>
    request<CapabilityDiscoveryRun>(`/capability-discovery/runs/${encodeURIComponent(runId)}`),
  getCapabilityAgentInventory: (runId: string) =>
    request<Record<string, unknown>>(
      `/capability-discovery/runs/${encodeURIComponent(runId)}/agent-inventory`,
    ),
  getCapabilityCandidate: (candidateId: string) =>
    request<CapabilityCandidateDetail>(`/capability-candidates/${encodeURIComponent(candidateId)}`),
  importValueOpsFixture: () =>
    request<Record<string, unknown>>("/capability-discovery/import/valueops", { method: "POST" }),
  validateCapabilityCandidate: (candidateId: string) =>
    request<CapabilityCandidate>(
      `/capability-candidates/${encodeURIComponent(candidateId)}/validate`,
      { method: "POST" },
    ),
  decideCapabilityCandidate: (
    candidateId: string,
    decision: "approve" | "reject",
    expectedDigest: string,
    comment: string,
  ) =>
    request<CapabilityCandidate>(
      `/capability-candidates/${encodeURIComponent(candidateId)}/${decision}`,
      {
        method: "POST",
        body: JSON.stringify({ expectedDigest, comment: comment || null }),
      },
    ),
  processCapabilityOutbox: () =>
    request<CapabilityOutboxStatus>("/catalog/outbox/process", { method: "POST" }),
  getCapabilityOutbox: (limit = 100) =>
    request<CapabilityOutboxStatus>(`/catalog/outbox?limit=${limit}`),
  retryCapabilityOutbox: (eventId: string) =>
    request<CapabilityOutboxEvent>(`/catalog/outbox/${encodeURIComponent(eventId)}/retry`, {
      method: "POST",
    }),
  getComponent: (componentId: string) =>
    request<SoftwareComponent>(`/components/${encodeURIComponent(componentId)}`),
  listApprovals: (status?: PlatformApproval["status"]) =>
    request<PlatformApproval[]>(`/approvals${status ? `?approval_status=${status}` : ""}`),
  decideApproval: (approvalId: string, decision: "approve" | "reject", note?: string) =>
    request<PlatformApproval>(`/approvals/${encodeURIComponent(approvalId)}/${decision}`, {
      method: "POST",
      body: JSON.stringify({ decided_by: "platform.approver", note: note ?? null }),
    }),
};
