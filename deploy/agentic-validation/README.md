# Feature frontend

Repository folder: `valueai-draft`. Build/push branch: `abd-aifeature` (the `feature/agentic-validation` rule is also retained).

Feature images have `agentic-BUILD-COMMIT` tags and never replace latest. Deploy with `deploy.ps1 -FrontendImage <pipeline image>` to `dis-cmb-716155`. It creates only `orchestra-validation-frontend` Deployment/Service/Route and proxies API traffic to `orchestra-validation-backend:8000`.

Production mode uses real Keycloak; fixture authentication is disabled. Register the new Route with the existing Keycloak client. Runtime backend URL is supplied by the feature manifest. The team LiteLLM gateway is called by the backend, never directly by the browser. Full prerequisites are in the backend repository's `deploy/agentic-validation/README.md`.
