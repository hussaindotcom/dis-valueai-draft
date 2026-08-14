import { createFileRoute } from "@tanstack/react-router";
import { Check, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { platformApi, type PlatformApproval } from "@/lib/platform-api";

export const Route = createFileRoute("/approvals")({
  head: () => ({
    meta: [
      { title: "Approvals — Value AI" },
      { name: "description", content: "Human decisions for paused Value AI workflow runs." },
    ],
  }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const [approvals, setApprovals] = useState<PlatformApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadApprovals = useCallback(async () => {
    try {
      setApprovals(await platformApi.listApprovals());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load approvals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApprovals();
    const timer = window.setInterval(() => void loadApprovals(), 1500);
    return () => window.clearInterval(timer);
  }, [loadApprovals]);

  const decide = async (approval: PlatformApproval, decision: "approve" | "reject") => {
    setDeciding(approval.id);
    try {
      await platformApi.decideApproval(
        approval.id,
        decision,
        decision === "approve" ? "Demo evidence reviewed" : "Rejected during demo review",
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
        {pending.map((approval) => (
          <article key={approval.id} className="panel p-5">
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
            <p className="mt-2 text-xs text-muted-foreground">
              This decision controls a simulated executor. It does not make an external
              infrastructure change.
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
        ))}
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
                  {approval.decided_by} ·{" "}
                  {approval.decided_at ? new Date(approval.decided_at).toLocaleString() : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
