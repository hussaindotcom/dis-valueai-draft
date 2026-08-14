import type {
  SavedWorkflow,
  SavedWorkflowRun,
  WorkflowPayload,
  WorkflowRunNodeStatus,
} from "./types";

const legacyStorageKey = "value-ai.workflow.my-workflow";
const savedWorkflowsKey = "value-ai.saved-workflows";
const savedWorkflowRunsKey = "value-ai.workflow-runs";
export const workflowsChangedEvent = "value-ai-workflows-changed";
export const workflowRunProgressEvent = "value-ai-workflow-run-progress";
const workflowApiUrl = import.meta.env["VITE_WORKFLOW_API_URL"] as string | undefined;

async function request(path: string, method: "PUT" | "POST" | "DELETE", payload?: WorkflowPayload) {
  if (!workflowApiUrl) return null;
  const response = await fetch(`${workflowApiUrl.replace(/\/$/, "")}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  if (!response.ok) throw new Error(`Workflow API request failed (${response.status}).`);
  return response;
}

function readSavedWorkflows(): SavedWorkflow[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(localStorage.getItem(savedWorkflowsKey) ?? "[]") as unknown;
    if (Array.isArray(saved)) return saved as SavedWorkflow[];
  } catch {
    // Ignore invalid legacy browser data and start with an empty collection.
  }
  return [];
}

function writeSavedWorkflow(payload: WorkflowPayload, status: SavedWorkflow["status"]) {
  const saved: SavedWorkflow = { ...payload, status, savedAt: new Date().toISOString() };
  const workflows = readSavedWorkflows().filter((item) => item.workflow.id !== payload.workflow.id);
  localStorage.setItem(savedWorkflowsKey, JSON.stringify([saved, ...workflows]));
  localStorage.setItem(legacyStorageKey, JSON.stringify(payload));
  window.dispatchEvent(new Event(workflowsChangedEvent));
}

function removeSavedWorkflow(workflowId: string) {
  const workflows = readSavedWorkflows().filter((item) => item.workflow.id !== workflowId);
  localStorage.setItem(savedWorkflowsKey, JSON.stringify(workflows));
  if (workflowId === "my-workflow") localStorage.removeItem(legacyStorageKey);
  window.dispatchEvent(new Event(workflowsChangedEvent));
}

function readSavedWorkflowRuns(): SavedWorkflowRun[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(localStorage.getItem(savedWorkflowRunsKey) ?? "[]") as unknown;
    if (Array.isArray(saved)) return saved as SavedWorkflowRun[];
  } catch {
    // Ignore malformed local run history.
  }
  return [];
}

function writeSavedWorkflowRun(run: SavedWorkflowRun) {
  const runs = readSavedWorkflowRuns().filter((item) => item.id !== run.id);
  localStorage.setItem(savedWorkflowRunsKey, JSON.stringify([run, ...runs]));
  window.dispatchEvent(new Event(workflowsChangedEvent));
}

export const workflowService = {
  endpoint: workflowApiUrl ?? null,
  listSaved: readSavedWorkflows,
  getSaved(workflowId: string) {
    return readSavedWorkflows().find((item) => item.workflow.id === workflowId) ?? null;
  },
  listRuns: readSavedWorkflowRuns,
  getRun(runId: string) {
    return readSavedWorkflowRuns().find((item) => item.id === runId) ?? null;
  },
  saveRun(run: SavedWorkflowRun) {
    writeSavedWorkflowRun(run);
  },
  async save(payload: WorkflowPayload) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}`,
      "PUT",
      payload,
    );
    writeSavedWorkflow(payload, "draft");
    return { mode: response ? ("api" as const) : ("local" as const) };
  },
  async publish(payload: WorkflowPayload) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}/publish`,
      "POST",
      payload,
    );
    writeSavedWorkflow(payload, "published");
    return { mode: response ? ("api" as const) : ("local" as const) };
  },
  async delete(workflowId: string) {
    const response = await request(`/workflows/${encodeURIComponent(workflowId)}`, "DELETE");
    removeSavedWorkflow(workflowId);
    return { mode: response ? ("api" as const) : ("local" as const) };
  },
  async run(payload: WorkflowPayload) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}/runs`,
      "POST",
      payload,
    );
    const id = `run-${Date.now()}`;
    const startedAt = new Date().toISOString();
    const statuses: Record<string, WorkflowRunNodeStatus> = Object.fromEntries(
      payload.workflow.nodes.map((node) => [node.id, "pending" as const]),
    );
    const persist = (status: SavedWorkflowRun["status"], completed = false) => {
      const run: SavedWorkflowRun = {
        id,
        workflowId: payload.workflow.id,
        workflowName: payload.workflow.name,
        startedAt,
        ...(completed ? { completedAt: new Date().toISOString() } : {}),
        status,
        nodeStatuses: { ...statuses },
        payload,
      };
      writeSavedWorkflowRun(run);
      window.dispatchEvent(new CustomEvent(workflowRunProgressEvent, { detail: run }));
    };

    const nodesById = new Map(payload.workflow.nodes.map((node) => [node.id, node]));
    const indegree = new Map(payload.workflow.nodes.map((node) => [node.id, 0]));
    const outgoing = new Map(payload.workflow.nodes.map((node) => [node.id, [] as string[]]));
    payload.workflow.edges.forEach((edge) => {
      if (!indegree.has(edge.source) || !indegree.has(edge.target)) return;
      indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1);
      outgoing.get(edge.source)?.push(edge.target);
    });
    const queue = payload.workflow.nodes
      .filter((node) => indegree.get(node.id) === 0)
      .map((node) => node.id);
    const orderedNodeIds: string[] = [];
    while (queue.length) {
      const nodeId = queue.shift();
      if (!nodeId) continue;
      orderedNodeIds.push(nodeId);
      for (const target of outgoing.get(nodeId) ?? []) {
        const next = (indegree.get(target) ?? 1) - 1;
        indegree.set(target, next);
        if (next === 0) queue.push(target);
      }
    }
    payload.workflow.nodes.forEach((node) => {
      if (!orderedNodeIds.includes(node.id)) orderedNodeIds.push(node.id);
    });

    persist("running");
    for (const nodeId of orderedNodeIds) {
      const node = nodesById.get(nodeId);
      if (!node) continue;
      statuses[node.id] = "running";
      persist("running");
      await new Promise((resolve) => setTimeout(resolve, 850));
      const failed =
        node.config["simulateFailure"] === true || node.config["executionResult"] === "failed";
      statuses[node.id] = failed ? "failed" : "succeeded";
      if (failed) {
        persist("failed", true);
        throw new Error(`${node.label} failed and stopped the workflow.`);
      }
      persist("running");
    }
    persist("succeeded", true);
    return { mode: response ? ("api" as const) : ("local" as const), runId: id };
  },
};
