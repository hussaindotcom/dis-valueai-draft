import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  platformApi,
  type CapabilityCandidate,
  type CapabilityCandidateDetail,
  type CapabilityDiscoveryRun,
  type CapabilityOutboxEvent,
  type EffectiveCapability,
} from "@/lib/platform-api";

function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="mono max-h-72 overflow-auto rounded-xl bg-slate-950 p-3 text-[10px] text-slate-100">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function CapabilityLifecyclePanel() {
  const [candidates, setCandidates] = useState<CapabilityCandidate[]>([]);
  const [runs, setRuns] = useState<CapabilityDiscoveryRun[]>([]);
  const [inventory, setInventory] = useState<{ runId: string; data: Record<string, unknown> } | null>(null);
  const [effective, setEffective] = useState<EffectiveCapability[]>([]);
  const [selected, setSelected] = useState<CapabilityCandidateDetail | null>(null);
  const [outbox, setOutbox] = useState<CapabilityOutboxEvent[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (selectedId?: string) => {
    const [candidateResult, developmentResult, uatResult, productionResult, outboxResult, runResult] = await Promise.all([
      platformApi.listCapabilityCandidates(),
      platformApi.listEffectiveCapabilities("development"),
      platformApi.listEffectiveCapabilities("uat"),
      platformApi.listEffectiveCapabilities("production"),
      platformApi.getCapabilityOutbox(),
      platformApi.listCapabilityDiscoveryRuns(),
    ]);
    setCandidates(candidateResult.items);
    setEffective([...new Map([...developmentResult.items, ...uatResult.items, ...productionResult.items].map((item) => [`${item.capabilityId}:${item.digest}`, item])).values()]);
    setOutbox(outboxResult.events);
    setRuns(runResult.items);
    if (selectedId) setSelected(await platformApi.getCapabilityCandidate(selectedId));
  }, []);

  useEffect(() => {
    void load().catch((reason: unknown) =>
      setError(reason instanceof Error ? reason.message : "Unable to load capabilities."),
    );
  }, [load]);

  async function act(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      await load(selected?.candidateId);
      toast.success(message);
      setError(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Capability action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function processOutbox() {
    setBusy(true);
    try {
      const result = await platformApi.processCapabilityOutbox();
      await load(selected?.candidateId);
      const failures = result.events.filter((event) => event.status === "failed");
      if (failures.length) {
        const reason = failures[0]?.lastError ?? "The catalog worker did not provide an error.";
        setError(`Catalog publication failed: ${reason}`);
        toast.error("Capability publication failed");
      } else {
        setError(undefined);
        toast.success(`${result.published ?? 0} capability revisions published`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to process publication outbox.");
    } finally {
      setBusy(false);
    }
  }

  const selectedRun = runs.find((run) => run.runId === selected?.discoveryRunId);
  const selectedInsight = selectedRun?.counts.interpretation?.insights.find(
    (insight) => insight.sourceKey === `${selected?.capabilityId}@${selected?.version}`,
  );

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Capability candidates"
        description="Discovery evidence stays quarantined here until validation, exact-digest approval, catalog publication, and synchronization complete."
        action={
          <div className="flex gap-2">
            {import.meta.env.DEV ? (
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  void act(platformApi.importValueOpsFixture, "ValueOps fixture imported")
                }
              >
                Import fixture
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void processOutbox()}
            >
              Process outbox
            </Button>
          </div>
        }
      />
      {error ? <div className="panel p-3 text-sm text-destructive">{error}</div> : null}
      {runs.length ? (
        <div className="panel space-y-2 p-4">
          <p className="text-xs font-semibold">Discovery runs and source evidence</p>
          {runs.slice(0, 10).map((run) => (
            <div key={run.runId} className="rounded-xl border border-border p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-primary">{run.adapterId}</span>
                <Pill variant={run.status === "succeeded" ? "success" : "warning"}>{run.status}</Pill>
                <span>{run.sourceType}</span>
                <span>{run.counts.total ?? 0} discovered</span>
                <span>{run.counts.unresolved?.length ?? 0} unresolved</span>
                {run.counts.interpretation ? <span>LLM interpreted {run.counts.interpretation.insights.length} claims</span> : null}
              </div>
              {run.errorSummary ? <p className="mt-2 text-destructive">{run.errorSummary}</p> : null}
              {run.sourceType === "agent-discovery-live" ? (
                <>
                  <JsonBlock value={{ interpretation: run.counts.interpretation, evidence: run.counts.evidence, unresolved: run.counts.unresolved, manifestDigest: run.manifestDigest }} />
                  {run.status === "succeeded" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (inventory?.runId === run.runId) {
                          setInventory(null);
                          return;
                        }
                        void platformApi.getCapabilityAgentInventory(run.runId)
                          .then((data) => setInventory({ runId: run.runId, data }))
                          .catch((reason: unknown) => setError(
                            reason instanceof Error ? reason.message : "Unable to load agent inventory.",
                          ));
                      }}
                    >
                      {inventory?.runId === run.runId ? "Hide agent inventory" : "View agent inventory"}
                    </Button>
                  ) : null}
                  {inventory?.runId === run.runId ? <JsonBlock value={inventory.data} /> : null}
                </>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {outbox.length ? (
        <div className="panel space-y-2 p-4">
          <p className="text-xs font-semibold">Catalog publication status</p>
          {outbox.map((event) => (
            <div key={event.eventId} className="rounded-xl border border-border p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-primary">{event.capabilityRef.id ?? event.eventId}</span>
                <Pill variant={event.status === "delivered" ? "success" : "warning"}>
                  {event.status}
                </Pill>
                <span className="text-muted-foreground">attempts: {event.attemptCount}</span>
              </div>
              {event.lastError ? (
                <div className="mt-2 flex items-start justify-between gap-3">
                  <p className="mono break-words text-[10px] text-destructive">{event.lastError}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () => platformApi.retryCapabilityOutbox(event.eventId),
                        "Publication retry completed",
                      )
                    }
                  >
                    Retry
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {candidates.map((candidate) => (
          <button
            key={candidate.candidateId}
            type="button"
            className="panel p-4 text-left"
            onClick={() =>
              void platformApi.getCapabilityCandidate(candidate.candidateId).then(setSelected)
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-sm text-primary">{candidate.capabilityId}</span>
              <Pill>{candidate.version}</Pill>
              <Pill variant={candidate.validationStatus === "PASSED" ? "success" : "warning"}>
                {candidate.state}
              </Pill>
              <Pill>{candidate.riskLevel}</Pill>
              {candidate.capabilityLevel ? <Pill>{candidate.capabilityLevel}</Pill> : null}
              {candidate.domain ? <Pill>{candidate.domain}</Pill> : null}
            </div>
            <p className="mono mt-2 truncate text-[10px] text-muted-foreground">
              {candidate.digest}
            </p>
          </button>
        ))}
      </div>

      {selected ? (
        <div className="panel space-y-4 p-5">
          <SectionTitle
            title={`${selected.capabilityId} · ${selected.version}`}
            description={selected.digest}
          />
          <div className="grid gap-4 xl:grid-cols-2">
            {selectedInsight ? (
              <div className="space-y-2 xl:col-span-2">
                <p className="text-xs font-semibold">LLM interpretation of verified source claim</p>
                <JsonBlock value={{ providerSummary: selectedRun?.counts.interpretation?.providerSummary, insight: selectedInsight }} />
              </div>
            ) : null}
            <div className="space-y-2">
              <p className="text-xs font-semibold">Executable contract</p>
              <JsonBlock value={selected.contract} />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Provenance and validation gates</p>
              <JsonBlock
                value={{ provenance: selected.provenance, validation: selected.validationResults }}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Previous revision diff inputs</p>
              <JsonBlock value={selected.previousRevision} />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Approval history</p>
              <JsonBlock value={selected.approvalHistory} />
            </div>
          </div>
          <Textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Approval or rejection comment"
          />
          <div className="flex gap-2">
            <Button
              disabled={
                busy || !["DISCOVERED", "VALIDATION_FAILED", "REJECTED"].includes(selected.state)
              }
              onClick={() =>
                void act(
                  () => platformApi.validateCapabilityCandidate(selected.candidateId),
                  "Validation completed",
                )
              }
            >
              Validate
            </Button>
            <Button
              disabled={busy || selected.state !== "PENDING_APPROVAL"}
              onClick={() =>
                void act(
                  () =>
                    platformApi.decideCapabilityCandidate(
                      selected.candidateId,
                      "approve",
                      selected.digest,
                      comment,
                    ),
                  "Exact digest approved",
                )
              }
            >
              Approve digest
            </Button>
            <Button
              variant="destructive"
              disabled={busy || selected.state !== "PENDING_APPROVAL"}
              onClick={() =>
                void act(
                  () =>
                    platformApi.decideCapabilityCandidate(
                      selected.candidateId,
                      "reject",
                      selected.digest,
                      comment,
                    ),
                  "Candidate rejected",
                )
              }
            >
              Reject
            </Button>
          </div>
        </div>
      ) : null}

      <SectionTitle
        title="Published capabilities"
        description="Only effective, catalog-synchronized revisions are available to the workflow canvas."
      />
      <div className="grid gap-3 lg:grid-cols-2">
        {effective.map((capability) => (
          <div key={`${capability.capabilityId}:${capability.digest}`} className="panel p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-sm text-primary">{capability.capabilityId}</span>
              <Pill variant="success">{capability.availability}</Pill>
              <Pill>{capability.lifecycle}</Pill>
              {capability.capabilityLevel ? <Pill>{capability.capabilityLevel}</Pill> : null}
              {capability.domain ? <Pill>{capability.domain}</Pill> : null}
              {capability.supportedEnvironments?.map((environment) => (
                <Pill key={environment}>{environment}</Pill>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {capability.title} · {capability.adapter} · {capability.plane}
            </p>
            <p className="mono mt-2 truncate text-[10px] text-muted-foreground">
              {capability.digest}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
