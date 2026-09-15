# Frontend OpenShift deployment

`frontend.yaml` deploys `docker.io/ghulam6703/valueai-frontend:3` into
`dis-cmb-716155`, creates the internal Service, and exposes the only public Route used by Orchestra.
The Route allows a 120-second response window for LLM-backed IDP discovery.

The production image runs the TanStack/Nitro Node server on port `8080`. That server proxies
`/api/*` and `/health/*` to `http://valueai-backend:8000`, so no backend Route or build-time API URL
is required.

```cmd
oc project dis-cmb-716155
oc apply -f openshift\frontend.yaml
oc rollout status deployment/valueai-frontend --timeout=180s
oc get route valueai-frontend
```

See `D:\valueai\valueai-backend\openshift\README.md` for the complete PostgreSQL, SCM agent,
backend, and frontend deployment order.
