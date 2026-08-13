import type { SavedWorkflow, WorkflowPayload } from "./types";

const legacyStorageKey = "value-ai.workflow.my-workflow";
const savedWorkflowsKey = "value-ai.saved-workflows";
export const workflowsChangedEvent = "value-ai-workflows-changed";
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

export const workflowService = {
  endpoint: workflowApiUrl ?? null,
  listSaved: readSavedWorkflows,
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
    if (!response) throw new Error("Set VITE_WORKFLOW_API_URL before running workflows.");
    return { mode: "api" as const };
  },
};
