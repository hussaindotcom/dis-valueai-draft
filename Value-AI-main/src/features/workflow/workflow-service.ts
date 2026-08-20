import type { SavedWorkflow, WorkflowPayload } from "./types";
import { platformApi, platformApiUrl, type PlatformRun } from "@/lib/platform-api";
import { toPlatformDefinition } from "./workflow-utils";

const legacyStorageKey = "value-ai.workflow.my-workflow";
const savedWorkflowsKey = "value-ai.saved-workflows";
export const workflowsChangedEvent = "value-ai-workflows-changed";
const backendWorkflowIdKey = "orchestra.workflow.backend-id.my-workflow";
const workflowNameKey = "orchestra.workflow.name.my-workflow";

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
  endpoint: platformApiUrl,
  listSaved: readSavedWorkflows,
  rememberedName() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(workflowNameKey);
  },
  rememberName(name: string) {
    localStorage.setItem(workflowNameKey, name);
  },
  async save(payload: WorkflowPayload) {
    const definition = toPlatformDefinition(payload);
    let workflowId = localStorage.getItem(backendWorkflowIdKey);
    if (workflowId) {
      try {
        await platformApi.updateWorkflowDraft(workflowId, payload.workflow.name, definition);
      } catch (error) {
        if (!(error instanceof Error) || !error.message.toLowerCase().includes("not found")) {
          throw error;
        }
        localStorage.removeItem(backendWorkflowIdKey);
        workflowId = null;
      }
    }
    if (!workflowId) {
      const created = await platformApi.createWorkflow(payload.workflow.name, definition);
      workflowId = created.workflow.id;
      localStorage.setItem(backendWorkflowIdKey, workflowId);
    }
    writeSavedWorkflow(payload, "draft");
    return { mode: "api" as const, workflowId };
  },
  async publish(payload: WorkflowPayload) {
    const { workflowId } = await this.save(payload);
    await platformApi.publish(workflowId);
    writeSavedWorkflow(payload, "published");
    return { mode: "api" as const, workflowId };
  },
  async delete(workflowId: string) {
    removeSavedWorkflow(workflowId);
    localStorage.removeItem(backendWorkflowIdKey);
    localStorage.removeItem(workflowNameKey);
    return { mode: "local" as const };
  },
  async run(payload: WorkflowPayload): Promise<{ mode: "api"; run: PlatformRun }> {
    const { workflowId } = await this.publish(payload);
    const run = await platformApi.startRun(workflowId);
    return { mode: "api", run };
  },
};
