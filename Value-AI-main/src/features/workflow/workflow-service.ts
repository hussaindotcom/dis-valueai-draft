import type { SavedWorkflow, WorkflowPayload } from "./types";
import { platformApi, platformApiUrl, type PlatformRun } from "@/lib/platform-api";
import { toPlatformDefinition } from "./workflow-utils";

const legacyStorageKey = "value-ai.workflow.my-workflow";
const savedWorkflowsKey = "value-ai.saved-workflows";
export const workflowsChangedEvent = "value-ai-workflows-changed";
const backendWorkflowIdKey = "orchestra.workflow.backend-id.my-workflow";
const workflowNameKey = "orchestra.workflow.name.my-workflow";
const workflowDescriptionKey = "orchestra.workflow.description.my-workflow";
const workflowUserScopeKey = "orchestra.workflow.user-scope";
export const configuredCredentialMarker = "[configured]";

function securePayloadForBrowser(payload: WorkflowPayload): WorkflowPayload {
  return {
    workflow: {
      ...payload.workflow,
      nodes: payload.workflow.nodes.map((node) =>
        node.providerId === "aws_rds_credentials"
          ? {
              ...node,
              config: {
                ...node.config,
                aws_access_key_id: configuredCredentialMarker,
                aws_secret_access_key: configuredCredentialMarker,
              },
            }
          : node,
      ),
    },
  };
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
  const securedPayload = securePayloadForBrowser(payload);
  const saved: SavedWorkflow = { ...securedPayload, status, savedAt: new Date().toISOString() };
  const workflows = readSavedWorkflows().filter((item) => item.workflow.id !== payload.workflow.id);
  localStorage.setItem(savedWorkflowsKey, JSON.stringify([saved, ...workflows]));
  localStorage.setItem(legacyStorageKey, JSON.stringify(securedPayload));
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
  rememberedDescription() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(workflowDescriptionKey);
  },
  rememberDescription(description: string) {
    localStorage.setItem(workflowDescriptionKey, description);
  },
  startNew() {
    removeSavedWorkflow("my-workflow");
    localStorage.removeItem(backendWorkflowIdKey);
    localStorage.removeItem(workflowNameKey);
    localStorage.removeItem(workflowDescriptionKey);
  },
  syncUserScope(scope: string) {
    if (localStorage.getItem(workflowUserScopeKey) === scope) return false;
    this.startNew();
    localStorage.setItem(workflowUserScopeKey, scope);
    return true;
  },
  async save(payload: WorkflowPayload, description = this.rememberedDescription() ?? "") {
    const definition = toPlatformDefinition(payload);
    let workflowId = localStorage.getItem(backendWorkflowIdKey);
    if (workflowId) {
      try {
        await platformApi.updateWorkflowDraft(
          workflowId,
          payload.workflow.name,
          description,
          definition,
        );
      } catch (error) {
        if (!(error instanceof Error) || !error.message.toLowerCase().includes("not found")) {
          throw error;
        }
        localStorage.removeItem(backendWorkflowIdKey);
        workflowId = null;
      }
    }
    if (!workflowId) {
      const created = await platformApi.createWorkflow(
        payload.workflow.name,
        description,
        definition,
      );
      workflowId = created.workflow.id;
      localStorage.setItem(backendWorkflowIdKey, workflowId);
    }
    writeSavedWorkflow(payload, "draft");
    return { mode: "api" as const, workflowId };
  },
  async publish(payload: WorkflowPayload, description = this.rememberedDescription() ?? "") {
    const { workflowId } = await this.save(payload, description);
    const result = await platformApi.publish(workflowId);
    writeSavedWorkflow(payload, result.status === "published" ? "published" : "draft");
    return { mode: "api" as const, workflowId, ...result };
  },
  async delete(workflowId: string) {
    const backendWorkflowId = localStorage.getItem(backendWorkflowIdKey);
    if (backendWorkflowId) await platformApi.deleteWorkflow(backendWorkflowId);
    removeSavedWorkflow(workflowId);
    localStorage.removeItem(backendWorkflowIdKey);
    localStorage.removeItem(workflowNameKey);
    localStorage.removeItem(workflowDescriptionKey);
    return { mode: "local" as const };
  },
  async run(payload: WorkflowPayload): Promise<{ mode: "api"; run: PlatformRun }> {
    const { workflowId } = await this.save(payload, this.rememberedDescription() ?? "");
    const run = await platformApi.startRun(workflowId, {}, { useDraft: true });
    return { mode: "api", run };
  },
};
