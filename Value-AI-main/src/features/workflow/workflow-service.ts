import type { WorkflowPayload } from "./types";

const storageKey = "value-ai.workflow.my-workflow";
const workflowApiUrl = import.meta.env["VITE_WORKFLOW_API_URL"] as string | undefined;

async function request(path: string, method: "PUT" | "POST", payload: WorkflowPayload) {
  if (!workflowApiUrl) return null;
  const response = await fetch(`${workflowApiUrl.replace(/\/$/, "")}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Workflow API request failed (${response.status}).`);
  return response;
}

export const workflowService = {
  endpoint: workflowApiUrl ?? null,
  async save(payload: WorkflowPayload) {
    const response = await request(
      `/workflows/${encodeURIComponent(payload.workflow.id)}`,
      "PUT",
      payload,
    );
    if (response) return { mode: "api" as const };
    localStorage.setItem(storageKey, JSON.stringify(payload));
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
