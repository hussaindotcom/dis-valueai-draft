import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

//const DEFAULT_BACKEND_URL = "http://valueai-backend:8000";
const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000"; //

function isBackendRequest(pathname: string): boolean {
  return (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/health" ||
    pathname.startsWith("/health/")
  );
}

function runtimeConfigResponse(): Response {
  return Response.json(
    {
      keycloakUrl: process.env["VITE_KEYCLOAK_URL"] ?? "",
      keycloakRealm: process.env["VITE_KEYCLOAK_REALM"] ?? "",
      keycloakClientId: process.env["VITE_KEYCLOAK_CLIENT_ID"] ?? "",
    },
    { headers: { "cache-control": "no-store" } },
  );
}

async function proxyToBackend(request: Request): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const configuredBackendUrl = process.env["VALUEAI_BACKEND_URL"] || DEFAULT_BACKEND_URL;
  const backendUrl = new URL(
    configuredBackendUrl.endsWith("/") ? configuredBackendUrl : `${configuredBackendUrl}/`,
  );
  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, backendUrl);
  const headers = new Headers(request.headers);

  // Let fetch generate transport-specific headers for the internal request.
  headers.delete("connection");
  headers.delete("content-length");
  headers.delete("host");
  headers.set("x-forwarded-host", incomingUrl.host);
  headers.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: "manual",
    signal: request.signal,
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }

  try {
    return await fetch(targetUrl, init);
  } catch (error) {
    console.error("Orchestra backend proxy failed", error);
    return Response.json(
      { detail: "Orchestra backend is unavailable." },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const pathname = new URL(request.url).pathname;
      if (pathname === "/runtime-config.json" && request.method === "GET") {
        return runtimeConfigResponse();
      }
      if (isBackendRequest(pathname)) {
        return await proxyToBackend(request);
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
