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

export async function deleteIdpIntegration(entryId: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(entryId)}`, { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}
