import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  platformApi,
  type CapabilityCandidate,
  type CapabilityCandidateDetail,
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
  const [effective, setEffective] = useState<EffectiveCapability[]>([]);
  const [selected, setSelected] = useState<CapabilityCandidateDetail | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async (selectedId?: string) => {
    const [candidateResult, effectiveResult] = await Promise.all([
      platformApi.listCapabilityCandidates(),
      platformApi.listEffectiveCapabilities("development"),
    ]);
    setCandidates(candidateResult.items);
    setEffective(effectiveResult.items);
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

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Capability candidates"
        description="Discovery evidence stays quarantined here until validation, exact-digest approval, catalog publication, and synchronization complete."
        action={
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                void act(platformApi.importValueOpsFixture, "ValueOps fixture imported")
              }
            >
              Import fixture
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act(platformApi.processCapabilityOutbox, "Publication outbox processed")
              }
            >
              Process outbox
            </Button>
          </div>
        }
      />
      {error ? <div className="panel p-3 text-sm text-destructive">{error}</div> : null}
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
