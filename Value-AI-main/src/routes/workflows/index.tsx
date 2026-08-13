import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  CircleDot,
  GitBranch,
  Layers,
  Play,
  Plug,
  Save,
  ShieldCheck,
  Sparkle,
  UploadCloud,
  Zap,
  CircleCheck,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { canvasEdges, canvasNodes, nodePalette, type CanvasNode } from "@/lib/orchestra-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/workflows/")({
  head: () => ({
    meta: [
      { title: "Workflow canvas — Orchestra" },
      {
        name: "description",
        content:
          "Visual DAG editor with triggers, AI, Terraform, security, Git and integration nodes plus human approval gates.",
      },
      { property: "og:title", content: "Workflow canvas — Orchestra" },
      {
        property: "og:description",
        content: "Compose governed deployment pipelines on an n8n-style canvas with policy and approval nodes.",
      },
    ],
  }),
  component: CanvasPage,
});

const groupIcon: Record<string, typeof Zap> = {
  Triggers: Zap,
  AI: Sparkle,
  Terraform: Layers,
  Security: ShieldCheck,
  Git: GitBranch,
  Integrations: Plug,
};

const NODE_W = 200;
const NODE_H = 66;

function CanvasPage() {
  const [selected, setSelected] = useState<CanvasNode>(canvasNodes[4]!);
  const [nodes] = useState(canvasNodes);

  return (
    <AppShell
      title="payments-deploy"
      breadcrumb={["workflows", "canvas", "payments-deploy v4"]}
      actions={
        <>
          <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => toast.success("Workflow saved as v5 draft")}>
            <Save className="size-4" /> Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => toast.success("Validation passed", { description: "8 nodes · 7 edges · no cycles · 18 policies bound" })}
          >
            <CircleCheck className="size-4" /> Validate
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => toast("Run queued", { description: "wf-run-4822 · awaiting approval at gate 6" })}>
            <Play className="size-4" /> Run
          </Button>
        </>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[230px_minmax(0,1fr)_270px]">
        <aside className="panel p-3">
          <SectionTitle title="Node palette" description="Drag onto canvas" />
          <ScrollArea className="h-[540px] pr-2">
            <div className="space-y-4">
              {nodePalette.map((group) => {
                const Icon = groupIcon[group.group] ?? Plug;
                return (
                  <div key={group.group}>
                    <p className="mono mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-primary">
                      <Icon className="size-3.5" /> {group.group}
                    </p>
                    <div className="space-y-1">
                      {group.nodes.map((n) => (
                        <button
                          key={n.type}
                          onClick={() => toast(`${n.label} node added`, { description: n.type })}
                          className="w-full rounded-md border border-border bg-background/50 px-2.5 py-2 text-left transition-colors hover:border-primary/50"
                        >
                          <p className="text-xs">{n.label}</p>
                          <p className="mono text-[10px] text-muted-foreground">{n.type}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </aside>

        <section className="panel signal-grid relative min-h-[560px] overflow-auto p-4">
          <div className="relative h-[520px] w-[560px]">
            <svg className="absolute inset-0 size-full" aria-hidden>
              {canvasEdges.map(([from, to]) => {
                const a = nodes.find((n) => n.id === from)!;
                const b = nodes.find((n) => n.id === to)!;
                const x1 = a.x + NODE_W / 2;
                const y1 = a.y + NODE_H;
                const x2 = b.x + NODE_W / 2;
                const y2 = b.y;
                const midY = (y1 + y2) / 2;
                return (
                  <path
                    key={`${from}-${to}`}
                    d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />
                );
              })}
            </svg>

            {nodes.map((node) => (
              <button
                key={node.id}
                onClick={() => setSelected(node)}
                style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
                className={cn(
                  "absolute rounded-lg border bg-surface px-3 py-2 text-left transition-all",
                  selected.id === node.id
                    ? "border-primary glow-ring"
                    : "border-border hover:border-border-strong",
                )}
              >
                <div className="flex items-center gap-1.5">
                  <CircleDot
                    className={cn(
                      "size-3",
                      node.status === "succeeded" && "text-success",
                      node.status === "running" && "animate-pulse text-info",
                      node.status === "awaiting_approval" && "text-warning",
                      node.status === "failed" && "text-destructive",
                      node.status === "queued" && "text-muted-foreground",
                    )}
                  />
                  <p className="truncate text-xs font-medium">{node.label}</p>
                </div>
                <p className="mono mt-1 truncate text-[10px] text-muted-foreground">{node.type}</p>
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Pill variant="success">7 edges validated</Pill>
            <Pill variant="warning">1 approval gate</Pill>
            <Pill variant="info">durable retries enabled</Pill>
          </div>
        </section>

        <aside className="panel p-4">
          <SectionTitle title="Properties" description={selected.type} />
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="node-label">Label</Label>
              <Input id="node-label" value={selected.label} readOnly className="bg-background" />
            </div>

            <div>
              <p className="mono mb-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">Inputs</p>
              <div className="space-y-1">
                {selected.inputs.map((i) => (
                  <div key={i} className="mono rounded-md border border-border bg-background/60 px-2.5 py-1.5 text-[11px]">
                    {i}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mono mb-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">Outputs</p>
              <div className="space-y-1">
                {selected.outputs.map((o) => (
                  <div key={o} className="mono rounded-md border border-border bg-background/60 px-2.5 py-1.5 text-[11px] text-primary">
                    {o}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Retries</Label>
                <span className="mono text-xs">{selected.retry}</span>
              </div>
              <Slider defaultValue={[selected.retry]} max={5} step={1} />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-background/60 p-2.5">
              <div>
                <p className="text-xs">Continue on failure</p>
                <p className="mono text-[10px] text-muted-foreground">off = halt the DAG</p>
              </div>
              <Switch />
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-background/60 p-2.5">
              <div>
                <p className="text-xs">Require approval</p>
                <p className="mono text-[10px] text-muted-foreground">enforced for prod by policy</p>
              </div>
              <Switch defaultChecked={selected.type === "approval.request"} />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5"
              onClick={() => toast.success("Published payments-deploy v5")}
            >
              <UploadCloud className="size-4" /> Publish version
            </Button>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
