import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  Clock3,
  FilePenLine,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { platformApi, platformApiUrl, type PlatformWorkflowDraft } from "@/lib/platform-api";
import { canRequestWorkflowPublish, hasPermission, isViewerOnly } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";

export const Route = createFileRoute("/workflows/my-workflows")({
  head: () => ({
    meta: [
      { title: "My Workflows - Orchestra" },
      {
        name: "description",
        content: "Manage your saved and published Orchestra workflows.",
      },
    ],
  }),
  component: MyWorkflowsPage,
});

type StatusFilter = "all" | "draft" | "published";
type OwnedWorkflow = PlatformWorkflowDraft & { latestVersion: number };

function workflowDescription(draft: PlatformWorkflowDraft) {
  return String(
    draft.workflow.configuration["description"] ||
      draft.definition.summary ||
      "User-created Orchestra workflow.",
  );
}

function MyWorkflowsPage() {
  const { data: user } = useAuthenticatedUser();
  const isAdmin = user?.roles?.includes("admin") === true;
  const userIdentifiers = useMemo(
    () =>
      new Set(
        [user?.sub, user?.username, user?.email]
          .filter((identifier): identifier is string => Boolean(identifier?.trim()))
          .map((identifier) => identifier.trim()),
      ),
    [user?.email, user?.sub, user?.username],
  );
  const canCreateWorkflow = hasPermission(user, "workflow:create") && !isViewerOnly(user);
  const canPublish = hasPermission(user, "workflow:publish") || canRequestWorkflowPublish(user);
  const canDelete = hasPermission(user, "workflow:delete");
  const [workflows, setWorkflows] = useState<OwnedWorkflow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [workflowToDelete, setWorkflowToDelete] = useState<PlatformWorkflowDraft | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [pendingWorkflowIds, setPendingWorkflowIds] = useState<Set<string>>(new Set());

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [records, publishRequests] = await Promise.all([
        platformApi.listWorkflows(),
        canPublish ? platformApi.listWorkflowPublishRequests() : Promise.resolve([]),
      ]);
      setPendingWorkflowIds(
        new Set(
          publishRequests
            .filter((request) => request.status === "pending")
            .map((request) => request.workflow_id),
        ),
      );
      const owned = records.filter(
        (workflow) =>
          workflow.golden_path_id === null &&
          (isAdmin || userIdentifiers.has(workflow.created_by)),
      );
      const drafts = await Promise.all(
        owned.map(async (workflow) => {
          const versions = await platformApi.listWorkflowVersions(workflow.id);
          try {
            return {
              ...(await platformApi.getWorkflowDraft(workflow.id)),
              latestVersion: versions[0]?.version ?? 0,
            } satisfies OwnedWorkflow;
          } catch {
            return {
              workflow,
              definition: {
                summary: String(
                  workflow.configuration["description"] ?? "User-created Orchestra workflow.",
                ),
                nodes: [],
              },
              latestVersion: versions[0]?.version ?? 0,
            } satisfies OwnedWorkflow;
          }
        }),
      );
      drafts.sort(
        (left, right) =>
          new Date(right.workflow.updated_at).getTime() -
          new Date(left.workflow.updated_at).getTime(),
      );
      setWorkflows(drafts);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load your workflows.");
    } finally {
      setLoading(false);
    }
  }, [canPublish, isAdmin, userIdentifiers]);

  useEffect(() => {
    void loadWorkflows();
  }, [loadWorkflows]);

  const visibleWorkflows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return workflows.filter((draft) => {
      if (statusFilter !== "all" && draft.workflow.status !== statusFilter) return false;
      if (!query) return true;
      return `${draft.workflow.name} ${workflowDescription(draft)}`.toLowerCase().includes(query);
    });
  }, [search, statusFilter, workflows]);

  const deleteWorkflow = async () => {
    if (!workflowToDelete) return;
    setDeleting(true);
    try {
      await platformApi.deleteWorkflow(workflowToDelete.workflow.id);
      setWorkflows((current) =>
        current.filter((item) => item.workflow.id !== workflowToDelete.workflow.id),
      );
      toast.success("Workflow deleted", {
        description: `${workflowToDelete.workflow.name} was removed from My Workflows.`,
      });
      setWorkflowToDelete(null);
    } catch (deleteError) {
      toast.error("Unable to delete workflow", {
        description: deleteError instanceof Error ? deleteError.message : "Unknown error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const publishWorkflow = async (draft: OwnedWorkflow) => {
    setPublishingId(draft.workflow.id);
    try {
      const result = await platformApi.publish(draft.workflow.id);
      toast.success(
        result.status === "published"
          ? `${draft.workflow.name} v${result.version} published`
          : `${draft.workflow.name} sent for approval`,
        {
          description:
            result.status === "published"
              ? "The workflow is now available under Published Workflows."
              : "An administrator can review the request from Approvals.",
        },
      );
      await loadWorkflows();
    } catch (publishError) {
      toast.error("Unable to publish workflow", {
        description: publishError instanceof Error ? publishError.message : "Unknown error",
      });
    } finally {
      setPublishingId(null);
    }
  };

  return (
    <AppShell title="My Workflows" breadcrumb={["orchestrate", "my workflows"]}>
      <SectionTitle
        title="Your workflow workspace"
        description="Open, edit, save, and publish the workflows you created in Orchestra"
        action={
          canCreateWorkflow ? (
            <Button asChild size="sm" className="gap-1.5">
              <Link to="/workflows">
                <Plus className="size-3.5" /> Create workflow
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="panel mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your workflows..."
            aria-label="Search your workflows"
          />
        </label>
        <div className="flex gap-2" aria-label="Filter workflows by status">
          {(["all", "draft", "published"] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? "default" : "outline"}
              onClick={() => setStatusFilter(status)}
              className="capitalize"
            >
              {status}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={loading}
          onClick={() => void loadWorkflows()}
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {error ? (
        <div className="panel border-destructive/30 p-5">
          <p className="text-sm font-medium text-destructive">Unable to load My Workflows</p>
          <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          <p className="mono mt-2 text-[10px] text-muted-foreground">{platformApiUrl}</p>
        </div>
      ) : null}

      {loading ? (
        <div className="panel p-6 text-sm text-muted-foreground">Loading your workflows...</div>
      ) : null}

      {!loading && !error && visibleWorkflows.length === 0 ? (
        <div className="panel grid min-h-64 place-items-center p-8 text-center">
          <div>
            <FilePenLine className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-base font-semibold">
              {workflows.length ? "No workflows match these filters" : "No saved workflows yet"}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              Save a workflow from the canvas to keep it here. Publish it when it is ready to appear
              under Published Workflows.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {visibleWorkflows.map((draft) => {
          const workflow = draft.workflow;
          return (
            <article key={workflow.id} className="panel flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="grid size-10 place-items-center rounded-xl border border-primary/20 bg-primary/8 text-primary">
                  <FilePenLine className="size-4" />
                </div>
                <Pill variant={workflow.status === "published" ? "success" : "neutral"}>
                  {workflow.status}
                </Pill>
              </div>

              <h2 className="mt-4 text-base font-semibold">{workflow.name}</h2>
              <p className="mt-2 min-h-10 flex-1 text-xs leading-5 text-muted-foreground">
                {workflowDescription(draft)}
              </p>

              <dl className="mt-4 grid gap-2 border-t border-border pt-4 text-[10px] text-muted-foreground">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5">
                    <CalendarDays className="size-3" /> Created
                  </dt>
                  <dd>{new Date(workflow.created_at).toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5">
                    <Clock3 className="size-3" /> Last edited
                  </dt>
                  <dd>{new Date(workflow.updated_at).toLocaleString()}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-1.5">
                    <UserRound className="size-3" /> Owner
                  </dt>
                  <dd>{workflow.created_by}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>Workflow steps</dt>
                  <dd>{draft.definition.nodes.length}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt>Latest published version</dt>
                  <dd>{draft.latestVersion ? `v${draft.latestVersion}` : "Not published"}</dd>
                </div>
              </dl>

              <div className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
                <Button asChild size="sm" className="gap-1.5">
                  <Link to="/workflows/custom/$workflowId" params={{ workflowId: workflow.id }}>
                    <FilePenLine className="size-3.5" /> Open editor
                  </Link>
                </Button>
                {canPublish && !pendingWorkflowIds.has(workflow.id) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    disabled={publishingId === workflow.id}
                    onClick={() => void publishWorkflow(draft)}
                  >
                    <Send className="size-3.5" />
                    {publishingId === workflow.id
                      ? "Publishing..."
                      : `Publish v${draft.latestVersion + 1}`}
                  </Button>
                ) : null}
                {pendingWorkflowIds.has(workflow.id) ? (
                  <Pill variant="warning">approval pending</Pill>
                ) : null}
                {canDelete ? (
                  <Button
                    size="icon"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    aria-label={`Delete ${workflow.name}`}
                    onClick={() => setWorkflowToDelete(draft)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      <Dialog
        open={Boolean(workflowToDelete)}
        onOpenChange={(open) => !open && !deleting && setWorkflowToDelete(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete workflow?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{workflowToDelete?.workflow.name}</strong> and its
              run history. Active runs are stopped first. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-6">
            <Button variant="outline" disabled={deleting} onClick={() => setWorkflowToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void deleteWorkflow()}>
              {deleting ? "Deleting..." : "Delete workflow"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
