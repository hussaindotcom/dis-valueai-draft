# Frontend OpenShift deployment

`frontend.yaml` deploys the Orchestra frontend into
`ai-vo-dev`, creates the internal Service, and exposes the only public Route used by Orchestra.

The production image runs the TanStack/Nitro Node server on port `8080`. That server proxies
`/api/*` and `/health/*` to `http://valueai-backend:8000`, so no backend Route or build-time API URL
is required.

```bash
oc project ai-vo-dev
oc apply -f k8-tanzania/frontend.yaml
oc set image deployment/valueai-frontend \
  frontend=docker.io/ghulam6703/valueai-frontend:<FRONTEND_BUILD>
oc rollout status deployment/valueai-frontend --timeout=180s
oc get route valueai-frontend
```

See `valueai-backend/k8-tanzania/README.md` for the PostgreSQL and backend deployment steps, and
`vo-ai/k8-tanzania/README.md` for the agent update and RBAC steps.
