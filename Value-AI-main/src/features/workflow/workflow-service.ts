import type { SavedWorkflow, TemplatePlane, WorkflowPayload } from "./types";

const legacyStorageKey = "value-ai.workflow.my-workflow";
const savedWorkflowsKey = "value-ai.saved-workflows";
const canvasTemplateKey = "value-ai.canvas-template-id";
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

function createTemplateId() {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid
    ? `template-${uuid}`
    : `template-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeSavedWorkflow(value: unknown): SavedWorkflow | null {
  if (!value || typeof value !== "object" || !("workflow" in value)) return null;
  const candidate = value as Partial<SavedWorkflow> & {
    savedAt?: string;
    workflow?: WorkflowPayload["workflow"];
  };
  if (!candidate.workflow?.id || !candidate.workflow.name) return null;
  const timestamp = candidate.updatedAt ?? candidate.savedAt ?? new Date().toISOString();
  return {
    templateId: candidate.templateId ?? `template-${candidate.workflow.id}`,
    plane: candidate.plane ?? "Integration Plane",
    status: candidate.status ?? "draft",
    createdAt: candidate.createdAt ?? timestamp,
    updatedAt: timestamp,
    workflow: candidate.workflow,
  };
}

function readSavedWorkflows(): SavedWorkflow[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = JSON.parse(localStorage.getItem(savedWorkflowsKey) ?? "[]") as unknown;
    if (!Array.isArray(saved)) return [];
    return saved
      .map((item) => normalizeSavedWorkflow(item))
      .filter((item): item is SavedWorkflow => item !== null);
  } catch {
    return [];
  }
}

function writeSavedWorkflow(
  payload: WorkflowPayload,
  plane: TemplatePlane,
  status: SavedWorkflow["status"],
  templateId?: string,
) {
  const now = new Date().toISOString();
  const id = templateId ?? createTemplateId();
  const workflows = readSavedWorkflows();
  const existing = workflows.find((item) => item.templateId === id);
  const saved: SavedWorkflow = {
    templateId: id,
    plane,
    status,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    ...payload,
  };
  const remaining = workflows.filter((item) => item.templateId !== id);
  localStorage.setItem(savedWorkflowsKey, JSON.stringify([saved, ...remaining]));
  localStorage.setItem(legacyStorageKey, JSON.stringify(payload));
  window.dispatchEvent(new Event(workflowsChangedEvent));
  return saved;
}

function removeSavedWorkflow(templateId: string) {
  const workflows = readSavedWorkflows().filter((item) => item.templateId !== templateId);
  localStorage.setItem(savedWorkflowsKey, JSON.stringify(workflows));
  window.dispatchEvent(new Event(workflowsChangedEvent));
}

export const workflowService = {
  endpoint: workflowApiUrl ?? null,
  listSaved: readSavedWorkflows,
  selectForCanvas(templateId: string) {
    localStorage.setItem(canvasTemplateKey, templateId);
  },
  takeSelectedForCanvas() {
    const templateId = localStorage.getItem(canvasTemplateKey);
    localStorage.removeItem(canvasTemplateKey);
    return templateId;
  },
  getSaved(templateId: string) {
    return readSavedWorkflows().find((item) => item.templateId === templateId) ?? null;
  },
  async save(payload: WorkflowPayload, plane: TemplatePlane, templateId?: string) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}`,
      "PUT",
      payload,
    );
    const template = writeSavedWorkflow(payload, plane, "draft", templateId);
    return { mode: response ? ("api" as const) : ("local" as const), template };
  },
  async publish(payload: WorkflowPayload, plane: TemplatePlane, templateId?: string) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}/publish`,
      "POST",
      payload,
    );
    const template = writeSavedWorkflow(payload, plane, "published", templateId);
    return { mode: response ? ("api" as const) : ("local" as const), template };
  },
  async delete(templateId: string) {
    removeSavedWorkflow(templateId);
    return { mode: "local" as const };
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
