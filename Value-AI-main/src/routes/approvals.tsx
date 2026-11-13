import { createFileRoute } from "@tanstack/react-router";
import { Check, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { hasAnyPermission, hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  platformApi,
  type PlatformApproval,
  type PlatformRun,
  type WorkflowPublishRequest,
} from "@/lib/platform-api";

type ApprovalsSearch = { approvalId?: string };
type PublishSort = "newest" | "oldest" | "name" | "status";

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
      {
        name: "description",
        content: "Review workflow publish requests and paused workflow runs.",
      },
    ],
  }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const { approvalId } = Route.useSearch();
  const { data: user, isLoading: userLoading } = useAuthenticatedUser();
  const canReviewRuns = hasPermission(user, "approvals:view");
  const canReviewWorkflowPublishes = hasAnyPermission(
    user,
    "approvals:view",
    "workflow:publish:request:view",
  );
  const [approvals, setApprovals] = useState<PlatformApproval[]>([]);
  const [publishRequests, setPublishRequests] = useState<WorkflowPublishRequest[]>([]);
  const [runs, setRuns] = useState<PlatformRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<PublishSort>("newest");
  const [selectedRequest, setSelectedRequest] = useState<WorkflowPublishRequest | null>(null);
  const [showWorkflow, setShowWorkflow] = useState(false);

  const loadApprovals = useCallback(async () => {
    if (userLoading) return;
    if (!user || !canReviewWorkflowPublishes) {
      setLoading(false);
      return;
    }
    try {
      const [nextPublishRequests, nextApprovals, nextRuns] = await Promise.all([
        platformApi.listWorkflowPublishRequests(),
        canReviewRuns ? platformApi.listApprovals() : Promise.resolve([]),
        canReviewRuns ? platformApi.listRuns() : Promise.resolve([]),
      ]);
      setPublishRequests(nextPublishRequests);
      setApprovals(nextApprovals);
      setRuns(nextRuns);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load approvals.");
    } finally {
      setLoading(false);
    }
  }, [canReviewRuns, canReviewWorkflowPublishes, user, userLoading]);

  useEffect(() => {
    void loadApprovals();
    const timer = window.setInterval(() => void loadApprovals(), 1500);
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

  const decidePublishRequest = async (
    request: WorkflowPublishRequest,
    decision: "approve" | "reject",
  ) => {
    setDeciding(request.id);
    try {
      const updated = await platformApi.decideWorkflowPublishRequest(request.id, decision);
      setPublishRequests((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSelectedRequest(updated);
      toast.success(
        decision === "approve"
          ? `${request.workflow_name} published`
          : `${request.workflow_name} publish request denied`,
        {
          description:
            decision === "approve"
              ? `Published as version ${updated.published_version}.`
              : "The developer can see the decision in Approvals.",
        },
      );
    } catch (decisionError) {
      toast.error("Unable to process publish request", {
        description: decisionError instanceof Error ? decisionError.message : "Unknown error",
      });
    } finally {
      setDeciding(null);
    }
  };

  const sortedRequests = useMemo(() => {
    const requests = [...publishRequests];
    requests.sort((left, right) => {
      if (sort === "name") return left.workflow_name.localeCompare(right.workflow_name);
      if (sort === "status") {
        const order = { pending: 0, approved: 1, rejected: 2 };
        return order[left.status] - order[right.status];
      }
      const timeDifference =
        new Date(left.requested_at).getTime() - new Date(right.requested_at).getTime();
      return sort === "newest" ? -timeDifference : timeDifference;
    });
    return requests;
  }, [publishRequests, sort]);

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
        title="Workflow publish requests"
        description={
          canReviewRuns
            ? "Review developer-submitted workflow versions before publishing them."
            : "Track your pending and approved workflow publish requests."
        }
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="publish-request-sort" className="text-xs text-muted-foreground">
              Sort
            </label>
            <select
              id="publish-request-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as PublishSort)}
              className="h-9 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Workflow name</option>
              <option value="status">Status</option>
            </select>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => void loadApprovals()}
            >
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
        }
      />
      {error ? (
        <div className="panel mb-4 border-destructive/30 p-4 text-xs text-destructive">{error}</div>
      ) : null}
      {loading ? (
        <div className="panel p-5 text-sm text-muted-foreground">Loading approval requests…</div>
      ) : null}
      {!loading && !sortedRequests.length ? (
        <div className="panel mb-8 p-5 text-sm text-muted-foreground">
          No workflow publish requests to display.
        </div>
      ) : null}
      <div className="mb-8 grid gap-3 xl:grid-cols-2">
        {sortedRequests.map((request) => (
          <article key={request.id} className="panel flex flex-wrap items-center gap-3 p-4">
            <Pill
              variant={
                request.status === "pending"
                  ? "warning"
                  : request.status === "approved"
                    ? "success"
                    : "danger"
              }
            >
              {request.status}
            </Pill>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{request.workflow_name}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Requested by {request.requested_by} ·{" "}
                {new Date(request.requested_at).toLocaleString()}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedRequest(request);
                setShowWorkflow(false);
              }}
            >
              View request
            </Button>
          </article>
        ))}
      </div>

      <Dialog
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => {
          if (!open && deciding === null) {
            setSelectedRequest(null);
            setShowWorkflow(false);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {selectedRequest ? (
            <>
              <DialogHeader>
                <DialogTitle>{selectedRequest.workflow_name}</DialogTitle>
                <DialogDescription>Workflow publish approval request</DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Pill
                  variant={
                    selectedRequest.status === "pending"
                      ? "warning"
                      : selectedRequest.status === "approved"
                        ? "success"
                        : "danger"
                  }
                >
                  {selectedRequest.status}
                </Pill>
                <span>Built by {selectedRequest.requested_by}</span>
                <span className="text-muted-foreground">
                  Requested {new Date(selectedRequest.requested_at).toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                {selectedRequest.definition.summary || "No workflow summary provided."}
              </p>
              {selectedRequest.decision_note ? (
                <p className="rounded-md border border-border p-3 text-xs">
                  Decision note: {selectedRequest.decision_note}
                </p>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                className="w-fit"
                onClick={() => setShowWorkflow((visible) => !visible)}
              >
                {showWorkflow ? "Hide workflow" : "View submitted workflow"}
              </Button>
              {showWorkflow ? (
                <div className="max-h-[42vh] space-y-2 overflow-y-auto rounded-lg border border-border bg-muted/30 p-3">
                  {selectedRequest.definition.nodes.map((node, index) => (
                    <div key={node.key} className="flex items-start gap-3">
                      <div className="grid size-7 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/10 text-xs text-primary">
                        {index + 1}
                      </div>
                      <div className="min-w-0 flex-1 rounded-md border border-border bg-background p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{node.label}</span>
                          <Pill>{node.kind || node.executor}</Pill>
                          {node.provider ? <Pill variant="neutral">{node.provider}</Pill> : null}
                        </div>
                        {node.description ? (
                          <p className="mt-1 text-xs text-muted-foreground">{node.description}</p>
                        ) : null}
                        {node.depends_on?.length ? (
                          <p className="mt-2 text-[10px] text-muted-foreground">
                            Depends on: {node.depends_on.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              <DialogFooter>
                {canReviewRuns && selectedRequest.status === "pending" ? (
                  <>
                    <Button
                      variant="outline"
                      disabled={deciding === selectedRequest.id}
                      onClick={() => void decidePublishRequest(selectedRequest, "reject")}
                    >
                      <X className="mr-1.5 size-3.5" /> Deny request
                    </Button>
                    <Button
                      disabled={deciding === selectedRequest.id}
                      onClick={() => void decidePublishRequest(selectedRequest, "approve")}
                    >
                      <Check className="mr-1.5 size-3.5" /> Approve and publish
                    </Button>
                  </>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {canReviewRuns ? (
        <section className="mt-8">
          <SectionTitle
            title="Pending run approvals"
            description="Approval nodes pause backend execution until a decision is persisted"
          />
          {!loading && !pending.length ? (
            <div className="panel p-5 text-sm text-muted-foreground">
              No workflow run is currently waiting for approval.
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
              <SectionTitle
                title="Run approval history"
                description="Persisted approvals and rejections"
              />
              <div className="space-y-2">
                {decided.map((approval) => (
                  <div key={approval.id} className="panel flex flex-wrap items-center gap-2 p-3">
                    <Pill variant={approval.status === "approved" ? "success" : "danger"}>
                      {approval.status}
                    </Pill>
                    <span className="text-xs">{approval.summary}</span>
                    <span className="mono ml-auto text-[10px] text-muted-foreground">
                      {actorLabel(approval.decided_by)} ·{" "}
                      {approval.decided_at ? new Date(approval.decided_at).toLocaleString() : ""}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </section>
      ) : null}
    </AppShell>
  );
}
