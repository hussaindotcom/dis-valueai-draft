import { getKeycloak } from "@/auth/keycloak";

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
  (import.meta.env["VITE_INTEGRATIONS_API_BASE_URL"] as string | undefined) ??
  "/api/v1/integrations/hub";

export type IdpApiResult = {
  success: boolean;
  message?: string;
  discovery_run_id?: string | null;
  discovery_status?: string | null;
  capabilities_discovered?: number | null;
};

export type SavedIntegration = {
  entry_id: string;
  display_name: string;
  path: string[];
  file_name: string | null;
  connected_at: string;
  last_verified_at: string | null;
};

export type SavedIntegrationDetail = SavedIntegration & {
  fields: Record<string, string>;
  configured_secret_fields: string[];
};

async function authorizedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const keycloak = getKeycloak();
  await keycloak.updateToken(30);
  const headers = new Headers(init.headers);
  if (keycloak.token) headers.set("Authorization", `Bearer ${keycloak.token}`);
  return fetch(input, { ...init, headers });
}

export type IdpDiscoveryStatus = {
  connection_id: string;
  provider_type: string;
  instance_id: string;
  display_name: string;
  environment: string;
  state: string;
  health: string;
  protocol_version: string;
  primary_plane: string;
  supported_planes: string[];
  catalog_revision: string | null;
  catalog_digest: string | null;
  capability_count: number;
  last_discovery_at: string | null;
  last_error: string | null;
  latest_discovery: {
    id: string;
    trigger: string;
    status: string;
    counts: Record<string, unknown>;
    validation_errors: string[];
  } | null;
};

function buildFormData(
  path: string[],
  values: Record<string, string>,
  file: File | null,
): FormData {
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
    const res = await authorizedFetch(`${API_BASE}/${encodeURIComponent(entryId)}/${endpoint}`, {
      method: "POST",
      body: buildFormData(path, values, file),
    });

    let data: Partial<IdpApiResult> & { detail?: string } = {};
    try {
      data = await res.json();
    } catch {
      // Non-JSON response body; fall through with whatever status info we have.
    }

    if (!res.ok) {
      return {
        success: false,
        message: data.message ?? data.detail ?? `Request failed (HTTP ${res.status})`,
      };
    }
    return { ...data, success: Boolean(data.success) };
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
    const res = await authorizedFetch(API_BASE);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Fetches non-secret values plus the names of configured secret fields. */
export async function getIdpConnection(entryId: string): Promise<SavedIntegrationDetail | null> {
  try {
    const res = await authorizedFetch(`${API_BASE}/${encodeURIComponent(entryId)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function deleteIdpIntegration(entryId: string): Promise<boolean> {
  try {
    const res = await authorizedFetch(`${API_BASE}/${encodeURIComponent(entryId)}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function discoverIdpCapabilities(entryId: string): Promise<IdpApiResult> {
  try {
    const res = await authorizedFetch(`${API_BASE}/${encodeURIComponent(entryId)}/discover`, {
      method: "POST",
    });
    const data = (await res.json()) as IdpApiResult & { detail?: string };
    if (!res.ok) {
      return {
        success: false,
        message: data.message ?? data.detail ?? `Request failed (HTTP ${res.status})`,
      };
    }
    return data;
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Capability discovery request failed",
    };
  }
}

export async function getIdpDiscoveryStatus(entryId: string): Promise<IdpDiscoveryStatus | null> {
  try {
    const res = await authorizedFetch(`${API_BASE}/${encodeURIComponent(entryId)}/discovery`);
    if (!res.ok) return null;
    return (await res.json()) as IdpDiscoveryStatus;
  } catch {
    return null;
  }
}
