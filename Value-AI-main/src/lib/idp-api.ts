// API client for the Integration Hub's connect flow, matching the backend
// implemented in app/integration_hub.py.
//
// Endpoints (base path configurable via VITE_INTEGRATIONS_API_BASE_URL,
// defaults to the FastAPI backend's real mount point):
//
//   POST   {API_BASE}/{entryId}/test
//   POST   {API_BASE}/{entryId}/save
//   GET    {API_BASE}
//   DELETE {API_BASE}/{entryId}
//
// Every request is multipart/form-data (even when there's no file) since
// that's what the backend's FastAPI Form()/File() parameters expect — this
// keeps a single code path instead of branching between JSON and multipart.
//
//   path   -> JSON.stringify(["kubernetes", "api_key"])  // "[]" if flat
//   fields -> JSON.stringify({ endpoint_url: "...", api_key: "..." })
//   file   -> the actual file blob, only present for the Kubeconfig File leaf
//
// Response body, for /test and /save:
//   { "success": true,  "message": "human-readable confirmation" }
//   { "success": false, "message": "human-readable reason for failure" }

const API_BASE =
  (import.meta.env.VITE_INTEGRATIONS_API_BASE_URL as string | undefined) ??
  "/api/v1/integrations/hub";

export type IdpApiResult = {
  success: boolean;
  message?: string;
};

export type SavedIntegration = {
  entry_id: string;
  path: string[];
  file_name: string | null;
  connected_at: string;
  last_verified_at: string | null;
};

export type SavedIntegrationDetail = SavedIntegration & {
  fields: Record<string, string>;
};

function buildFormData(path: string[], values: Record<string, string>, file: File | null): FormData {
  const formData = new FormData();
  formData.append("path", JSON.stringify(path));
  formData.append("fields", JSON.stringify(values));
  if (file) formData.append("file", file, file.name);
  return formData;
}

async function postIdpRequest(
  endpoint: "test" | "save",
  entryId: string,
  path: string[],
  values: Record<string, string>,
  file: File | null,
): Promise<IdpApiResult> {
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(entryId)}/${endpoint}`, {
      method: "POST",
      body: buildFormData(path, values, file),
    });

    let data: { success?: boolean; message?: string } = {};
    try {
      data = await res.json();
    } catch {
      // Non-JSON response body; fall through with whatever status info we have.
    }

    if (!res.ok) {
      return { success: false, message: data.message ?? `Request failed (HTTP ${res.status})` };
    }
    return { success: Boolean(data.success), message: data.message };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Network error reaching the server",
    };
  }
}

export function testIdpConnection(
  entryId: string,
  path: string[],
  values: Record<string, string>,
  file: File | null,
): Promise<IdpApiResult> {
  return postIdpRequest("test", entryId, path, values, file);
}

export function saveIdpIntegration(
  entryId: string,
  path: string[],
  values: Record<string, string>,
  file: File | null,
): Promise<IdpApiResult> {
  return postIdpRequest("save", entryId, path, values, file);
}

export async function listSavedIntegrations(): Promise<SavedIntegration[]> {
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Fetches a single saved connection WITH its decrypted field values — only
 * call this when the person explicitly opens "Manage" on a specific,
 * already-connected integration. Returns null if nothing is saved for this
 * entry yet (a fresh "Configure" rather than "Manage"), so callers can just
 * fall through to a blank form. */
export async function getIdpConnection(entryId: string): Promise<SavedIntegrationDetail | null> {
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(entryId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function deleteIdpIntegration(entryId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(entryId)}`, { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}
