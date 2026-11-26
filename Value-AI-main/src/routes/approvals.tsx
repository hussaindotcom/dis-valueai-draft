import { createFileRoute } from "@tanstack/react-router";
import { Check, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { MetaList, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { platformApi, type PlatformApproval, type PlatformRun } from "@/lib/platform-api";

type ApprovalsSearch = { approvalId?: string };

function actorLabel(actor: string | null) {
  if (!actor) return "platform.approver";
  return actor.startsWith("demo.") ? actor.replace("demo.", "platform.") : actor;
}

export const Route = createFileRoute("/approvals")({
  validateSearch: (search: Record<string, unknown>): ApprovalsSearch =>
    typeof search["approvalId"] === "string" ? { approvalId: search["approvalId"] } : {},
  head: () => ({
    meta: [
      { title: "Approvals — Orchestra" },
      { name: "description", content: "Human decisions for paused Orchestra workflow runs." },
    ],
  }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const { approvalId } = Route.useSearch();
  const [approvals, setApprovals] = useState<PlatformApproval[]>([]);
  const [runs, setRuns] = useState<PlatformRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadApprovals = useCallback(async () => {
    try {
      const nextApprovals = await platformApi.listApprovals();
      const pendingRunIds = [
        ...new Set(
          nextApprovals
            .filter((approval) => approval.status === "pending")
            .map((approval) => approval.run_id),
        ),
      ];
      const nextRuns = await Promise.all(pendingRunIds.map((runId) => platformApi.getRun(runId)));
      setApprovals(nextApprovals);
      setRuns(nextRuns);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load approvals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApprovals();
    const timer = window.setInterval(() => void loadApprovals(), 5000);
    return () => window.clearInterval(timer);
  }, [loadApprovals]);

  useEffect(() => {
    if (!approvalId || loading) return;
    document.getElementById(`approval-${approvalId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [approvalId, loading]);

  const decide = async (approval: PlatformApproval, decision: "approve" | "reject") => {
    setDeciding(approval.id);
    try {
      await platformApi.decideApproval(
        approval.id,
        decision,
        decision === "approve" ? "Plan and evidence reviewed" : "Plan rejected during review",
      );
      toast.success(decision === "approve" ? "Run approved and resumed" : "Run rejected");
      await loadApprovals();
    } catch (decisionError) {
      toast.error("Decision failed", {
        description: decisionError instanceof Error ? decisionError.message : "Unknown error",
      });
    } finally {
      setDeciding(null);
    }
  };

  const pending = approvals.filter((approval) => approval.status === "pending");
  const decided = approvals.filter((approval) => approval.status !== "pending");

  const planFor = (approval: PlatformApproval) => {
    const run = runs.find((candidate) => candidate.id === approval.run_id);
    const planNode = run?.node_runs.find((node) => node.node_key === "generate-change-plan");
    const plan = planNode?.output["plan"];
    return plan && typeof plan === "object" && !Array.isArray(plan)
      ? (plan as Record<string, unknown>)
      : null;
  };

  return (
    <AppShell title="Approvals" breadcrumb={["orchestrate", "approvals"]}>
      <SectionTitle
        title="Pending decisions"
        description="Approval nodes pause backend execution until a decision is persisted"
        action={
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => void loadApprovals()}
          >
            <RefreshCw className="size-3.5" /> Refresh
          </Button>
        }
      />
      {error ? (
        <div className="panel mb-4 border-destructive/30 p-4 text-xs text-destructive">{error}</div>
      ) : null}
      {loading ? (
        <div className="panel p-5 text-sm text-muted-foreground">Loading approvals…</div>
      ) : null}
      {!loading && !pending.length ? (
        <div className="panel p-5 text-sm text-muted-foreground">
          No workflow is currently waiting for approval.
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-2">
        {pending.map((approval) => {
          const plan = planFor(approval);
          const changes = Array.isArray(plan?.["changes"])
            ? (plan["changes"] as Record<string, unknown>[])
            : [];
          return (
            <article
              id={`approval-${approval.id}`}
              key={approval.id}
              className={`panel p-5 ${approval.id === approvalId ? "border-warning/60 ring-4 ring-warning/10" : ""}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Pill variant="warning">pending</Pill>
                <span className="mono text-[10px] text-muted-foreground">
                  run {approval.run_id.slice(0, 8)}
                </span>
                <span className="mono ml-auto text-[10px] text-muted-foreground">
                  {new Date(approval.requested_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-3 text-sm">{approval.summary}</p>
              {plan ? (
                <div className="mt-3 rounded-md border border-warning/30 bg-warning/5 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Pill variant="warning">{String(plan["workload_type"])}</Pill>
                    <span className="mono text-[10px] text-muted-foreground">
                      {String(plan["image"])}
                    </span>
                  </div>
                  <p className="mono mt-2 break-all text-[9px] text-muted-foreground">
                    Approved plan digest: {String(plan["plan_digest"])}
                  </p>
                  <div className="mt-3 space-y-1">
                    {changes.map((change) => (
                      <details
                        key={String(change["path"])}
                        className="rounded border border-border bg-background/60 p-2 text-[10px]"
                      >
                        <summary className="cursor-pointer">
                          <span className="mr-2 uppercase text-primary">
                            {String(change["operation"])}
                          </span>
                          <span className="mono">{String(change["path"])}</span>
                        </summary>
                        <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap bg-muted p-2 text-[9px] text-muted-foreground">
                          {String(change["content"] ?? "")}
                        </pre>
                      </details>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  No generated repository plan is attached to this approval.
                </p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                {plan
                  ? "Approval authorizes the SCM agent to apply only this plan on a new branch and open a pull request. It does not merge or deploy the change."
                  : "This approval controls the next workflow step; review the persisted run evidence before deciding."}
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  className="flex-1 gap-1.5"
                  disabled={deciding === approval.id}
                  onClick={() => void decide(approval, "approve")}
                >
                  <Check className="size-3.5" /> Approve and resume
                </Button>
                <Button
                  className="flex-1 gap-1.5"
                  variant="outline"
                  disabled={deciding === approval.id}
                  onClick={() => void decide(approval, "reject")}
                >
                  <X className="size-3.5" /> Reject
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {decided.length ? (
        <section className="mt-8">
          <SectionTitle title="Decision history" description="Persisted approvals and rejections" />
          <div className="space-y-2">
            {decided.map((approval) => (
              <div key={approval.id} className="panel flex flex-wrap items-center gap-2 p-3">
                <Pill variant={approval.status === "approved" ? "success" : "danger"}>
                  {approval.status}
                </Pill>
                <span className="text-xs">{approval.summary}</span>
                <span className="mono ml-auto text-[10px] text-muted-foreground">
                  <MetaList
                    items={[
                      actorLabel(approval.decided_by),
                      approval.decided_at ? new Date(approval.decided_at).toLocaleString() : "",
                    ]}
                  />
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
