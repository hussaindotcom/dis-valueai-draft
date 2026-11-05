import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { pullRequests, releases } from "@/lib/orchestra-data";
import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";

export const Route = createFileRoute("/git")({
  head: () => ({
    meta: [
      { title: "Git & releases — Orchestra" },
      {
        name: "description",
        content:
          "Semantic releases linked to commits, Terraform state snapshots, pull requests and one-click rollback.",
      },
      { property: "og:title", content: "Git & releases — Orchestra" },
      {
        property: "og:description",
        content: "Code and infrastructure versioned together, with rollback to any release.",
      },
    ],
  }),
  component: GitPage,
});

function GitPage() {
  const { data: user } = useAuthenticatedUser();
  const canRollback = hasPermission(user, "git:rollback");
  return (
    <AppShell title="Git & releases" breadcrumb={["govern", "git"]}>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="panel p-4 xl:col-span-2">
          <SectionTitle
            title="Releases"
            description="Every deploy creates a tag, a release record and a state snapshot"
          />
          <div className="space-y-2">
            {releases.map((r) => (
              <div
                key={`${r.app}-${r.version}`}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-3"
              >
                <span className="mono text-sm">{r.version}</span>
                <Pill>{r.app}</Pill>
                <Pill variant="info">{r.env}</Pill>
                <span className="mono text-[11px] text-muted-foreground">
                  {r.commit} · {r.branch} · {r.author}
                </span>
                <Pill
                  variant={
                    r.status === "deployed"
                      ? "success"
                      : r.status === "rolled_back"
                        ? "danger"
                        : r.status === "deploying"
                          ? "info"
                          : "neutral"
                  }
                  className="ml-auto"
                >
                  {r.status}
                </Pill>
                <span className="mono text-[11px] text-muted-foreground">{r.when}</span>
                {canRollback ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      toast(`Rollback plan generated for ${r.app} ${r.version}`, {
                        description: "approval required before apply",
                      })
                    }
                  >
                    Roll back
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel p-4">
            <SectionTitle
              title="Pull requests"
              description="Infrastructure changes ship as reviewable PRs"
            />
            <div className="space-y-2">
              {pullRequests.map((p) => (
                <div key={p.id} className="rounded-md border border-border bg-background/40 p-2.5">
                  <p className="text-xs">{p.title}</p>
                  <p className="mono mt-1 text-[10px] text-muted-foreground">
                    #{p.id} · {p.repo} · {p.author} · {p.state} · checks {p.checks}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="panel p-4">
            <SectionTitle title="Webhooks" />
            <div className="space-y-1.5 mono text-[11px] text-muted-foreground">
              <p>
                POST /api/v1/webhooks/github <span className="text-success">active</span>
              </p>
              <p>
                POST /api/v1/webhooks/gitlab <span className="text-success">active</span>
              </p>
              <p>events: push, pull_request, tag_create</p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
