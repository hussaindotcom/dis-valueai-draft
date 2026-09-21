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
  const [runDetail, setRunDetail] = useState<CapabilityDiscoveryRun | null>(null);
  const [inventory, setInventory] = useState<{ runId: string; data: Record<string, unknown> } | null>(null);
  const [effective, setEffective] = useState<EffectiveCapability[]>([]);
  const [selected, setSelected] = useState<CapabilityCandidateDetail | null>(null);
  const [outbox, setOutbox] = useState<CapabilityOutboxEvent[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (selectedId?: string) => {
    const [candidateResult, developmentResult, uatResult, productionResult, outboxResult, runResult] = await Promise.allSettled([
      platformApi.listCapabilityCandidates(),
      platformApi.listEffectiveCapabilities("development"),
      platformApi.listEffectiveCapabilities("uat"),
      platformApi.listEffectiveCapabilities("production"),
      platformApi.getCapabilityOutbox(),
      platformApi.listCapabilityDiscoveryRuns(),
    ]);
    const failures: string[] = [];
    const message = (label: string, reason: unknown) =>
      `${label}: ${reason instanceof Error ? reason.message : "request failed"}`;

    if (candidateResult.status === "fulfilled") setCandidates(candidateResult.value.items);
    else failures.push(message("Candidates", candidateResult.reason));

    const effectiveItems: EffectiveCapability[] = [];
    for (const [label, result] of [
      ["Development capabilities", developmentResult],
      ["UAT capabilities", uatResult],
      ["Production capabilities", productionResult],
    ] as const) {
      if (result.status === "fulfilled") effectiveItems.push(...result.value.items);
      else failures.push(message(label, result.reason));
    }
    setEffective([
      ...new Map(
        effectiveItems.map((item) => [`${item.capabilityId}:${item.digest}`, item]),
      ).values(),
    ]);

    if (outboxResult.status === "fulfilled") setOutbox(outboxResult.value.events);
    else failures.push(message("Publication status", outboxResult.reason));
    if (runResult.status === "fulfilled") setRuns(runResult.value.items);
    else failures.push(message("Discovery runs", runResult.reason));

    if (selectedId) {
      try {
        const detail = await platformApi.getCapabilityCandidate(selectedId);
        setSelected(detail);
        try {
          setRunDetail(await platformApi.getCapabilityDiscoveryRun(detail.discoveryRunId));
        } catch (reason) {
          failures.push(message("Discovery evidence", reason));
        }
      } catch (reason) {
        failures.push(message("Selected capability", reason));
      }
    }
    setError(failures.length ? `Some catalog data could not be loaded. ${failures.join(" ")}` : undefined);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function selectCandidate(candidateId: string) {
    try {
      const detail = await platformApi.getCapabilityCandidate(candidateId);
      setSelected(detail);
      try {
        setRunDetail(await platformApi.getCapabilityDiscoveryRun(detail.discoveryRunId));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load discovery evidence.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load capability details.");
    }
  }

  async function act(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      await load(selected?.candidateId);
      toast.success(message);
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

  const selectedRun =
    runDetail?.runId === selected?.discoveryRunId
      ? runDetail
      : runs.find((run) => run.runId === selected?.discoveryRunId);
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
          {runs.map((run) => (
            <div key={run.runId} className="rounded-xl border border-border p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mono text-primary">{run.adapterId}</span>
                <Pill variant={run.status === "succeeded" ? "success" : "warning"}>{run.status}</Pill>
                <span>{run.sourceType}</span>
                <span>{run.counts.total ?? 0} discovered</span>
                <span>{run.counts.unresolvedCount ?? 0} unresolved</span>
                {(run.counts.interpretationCount ?? 0) > 0 ? (
                  <span>LLM interpreted {run.counts.interpretationCount} claims</span>
                ) : null}
              </div>
              {run.errorSummary ? <p className="mt-2 text-destructive">{run.errorSummary}</p> : null}
              {run.sourceType === "agent-discovery-live" ? (
                <>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (runDetail?.runId === run.runId) {
                          setRunDetail(null);
                          return;
                        }
                        void platformApi.getCapabilityDiscoveryRun(run.runId)
                          .then(setRunDetail)
                          .catch((reason: unknown) => setError(
                            reason instanceof Error ? reason.message : "Unable to load discovery evidence.",
                          ));
                      }}
                    >
                      {runDetail?.runId === run.runId ? "Hide run evidence" : "View run evidence"}
                    </Button>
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
                  </div>
                  {runDetail?.runId === run.runId ? (
                    <JsonBlock value={{
                      interpretation: runDetail.counts.interpretation,
                      evidence: runDetail.counts.evidence,
                      unresolved: runDetail.counts.unresolved,
                      manifestDigest: runDetail.manifestDigest,
                    }} />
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
            onClick={() => void selectCandidate(candidate.candidateId)}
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
