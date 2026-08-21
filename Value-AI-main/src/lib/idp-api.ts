const API_BASE =
  (import.meta.env['VITE_INTEGRATIONS_API_BASE_URL'] as string | undefined) ?? "/api/integrations";

export type IdpApiResult = {
  success: boolean;
  message?: string | undefined;
};

function buildRequestBody(
  path: string[],
  values: Record<string, string>,
  file: File | null,
): { body: BodyInit; headers?: HeadersInit } {
  if (file) {
    const formData = new FormData();
    formData.append("path", JSON.stringify(path));
    formData.append("fields", JSON.stringify(values));
    formData.append("file", file, file.name);
    return { body: formData };
  }
  return {
    body: JSON.stringify({ path, fields: values }),
    headers: { "Content-Type": "application/json" },
  };
}

async function postIdpRequest(
  endpoint: "test" | "save",
  entryId: string,
  path: string[],
  values: Record<string, string>,
  file: File | null,
): Promise<IdpApiResult> {
  try {
    const { body, headers } = buildRequestBody(path, values, file);
    const url = `${API_BASE}/${encodeURIComponent(entryId)}/${endpoint}`;
    const init: RequestInit = { method: "POST", body };
    if (headers) {
      init.headers = headers;
    }
    const res = await fetch(url, init);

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
