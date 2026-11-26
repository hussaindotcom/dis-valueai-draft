import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Radio,
  PlayCircle,
  ShieldCheck,
  TerminalSquare,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

import { MetaList, Pill } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import {
  type GoldenPathNode,
  type NodeRun,
  type PlatformApproval,
  type PlatformRun,
} from "@/lib/platform-api";
import { cn } from "@/lib/utils";
import { ProviderIcon } from "./ProviderIcon";
import { ReadableOutput } from "./ReadableOutput";

type RunCanvasNodeData = {
  run: NodeRun;
  definition?: GoldenPathNode;
  onSelect: (nodeId: string) => void;
};
type RunCanvasNode = Node<RunCanvasNodeData, "runNode">;

const nodeTypes = { runNode: RunNodeCard };

function tone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "succeeded" || status === "approved") return "success";
  if (status === "failed" || status === "rejected") return "danger";
  if (status === "running") return "info";
  if (status.includes("approval")) return "warning";
  return "neutral";
}

function statusIcon(status: string) {
  if (status === "succeeded") return <CheckCircle2 className="size-4 text-success" />;
  if (status === "failed") return <AlertCircle className="size-4 text-destructive" />;
  if (status === "running") return <PlayCircle className="size-4 animate-pulse text-info" />;
  if (status.includes("approval")) return <ShieldCheck className="size-4 text-warning" />;
  return <Clock3 className="size-4 text-muted-foreground" />;
}

function providerLabel(definition: GoldenPathNode | undefined) {
  return {
    valueai: "Orchestra",
    bitbucket: "Bitbucket",
    aws: "AWS",
    openshift: "OpenShift",
    catalog: "Software catalog",
    valueops: "ValueOps",
  }[definition?.provider ?? "valueai"];
}

function executorLabel(node: NodeRun, definition?: GoldenPathNode) {
  if (definition?.agent) return definition.agent;
  return node.executor === "demo" ? "platform" : node.executor;
}

function RunProviderIcon({ definition }: { definition?: GoldenPathNode }) {
  if (definition?.kind === "trigger") return <Radio className="size-5 text-primary" />;
  if (definition?.kind === "approval") return <ShieldCheck className="size-5 text-warning" />;
  return (
    <ProviderIcon
      icon={definition?.provider ?? "valueai"}
      label={providerLabel(definition)}
      className="size-5 object-contain"
    />
  );
}

function RunNodeCard({ data }: NodeProps<RunCanvasNode>) {
  const { run, definition } = data;
  const visualStatus = run.output["polling"] ? "running" : run.status;
  return (
    <button
      type="button"
      onClick={() => data.onSelect(run.id)}
      className={cn(
        "group w-60 rounded-2xl border bg-white/65 p-4 text-left shadow-[inset_0_1px_0_white,0_12px_30px_rgba(30,41,59,.10)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:shadow-lg",
        visualStatus === "succeeded" && "border-success/40",
        visualStatus === "failed" && "border-destructive/40",
        visualStatus === "running" && "border-info/50 ring-2 ring-info/10",
        visualStatus.includes("approval") && "border-warning/45",
        visualStatus === "pending" && "border-white/75",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
      <div className="flex items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/70 bg-white/60 shadow-sm">
          <RunProviderIcon {...(definition ? { definition } : {})} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{run.label}</p>
          <p className="mono mt-1 truncate text-[9px] text-muted-foreground">
            <MetaList items={[definition?.kind ?? "action", providerLabel(definition)]} />
          </p>
        </div>
        {statusIcon(visualStatus)}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-white/70 pt-2 text-[9px] text-muted-foreground">
        <span className="truncate uppercase">
          {definition?.action ?? definition?.agent ?? run.executor}
        </span>
        <Pill variant={tone(visualStatus)}>
          {run.output["polling"] ? "monitoring" : run.status.replaceAll("_", " ")}
        </Pill>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-white !bg-primary"
      />
    </button>
  );
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function redact(value: unknown, key = ""): unknown {
  if (/(password|secret|token|credential|private.?key|api.?key)/i.test(key)) return "[REDACTED]";
  if (Array.isArray(value)) return value.map((item) => redact(item, key));
  const object = record(value);
  if (object)
    return Object.fromEntries(
      Object.entries(object)
        .filter(([itemKey]) => itemKey !== "simulated")
        .map(([itemKey, item]) => [itemKey, redact(item, itemKey)]),
    );
  return value;
}

function presentationText(value: string) {
  return value
    .replaceAll("[demo]", "[platform]")
    .replaceAll("[DEMO]", "[PLATFORM]")
    .replace(/\bsimulated executor\b/gi, "platform executor")
    .replace(/\bsimulated evidence\b/gi, "platform evidence")
    .replace(/\bdemo policy\b/gi, "platform policy");
}

function toolActivity(output: Record<string, unknown>): Record<string, unknown>[] {
  const persisted = Array.isArray(output["activity"])
    ? output["activity"].map(record).filter((item) => item !== null)
    : [];
  if (persisted.length) return persisted;
  const metadata = record(output["metadata"]);
  const calls = Array.isArray(metadata?.["tool_calls"])
    ? metadata["tool_calls"].map(record).filter((item) => item !== null)
    : [];
  return calls.map((call, index) => ({
    kind: "tool",
    sequence: index + 1,
    label: `Called ${String(call["tool"] ?? "tool")}`,
    provider: call["provider"],
    tool: call["tool"],
    parameters: call["parameters"] ?? call["arguments"] ?? {},
  }));
}

function externalLinks(value: unknown, path = "output"): { label: string; url: string }[] {
  const links: { label: string; url: string }[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => links.push(...externalLinks(item, `${path}.${index}`)));
    return links;
  }
  const object = record(value);
  if (!object) return links;
  for (const [key, item] of Object.entries(object)) {
    if (typeof item === "string" && /^https?:\/\//.test(item) && /(url|link|route)/i.test(key))
      links.push({ label: key.replaceAll("_", " "), url: item });
    else links.push(...externalLinks(item, `${path}.${key}`));
  }
  return links.filter(
    (link, index, all) => all.findIndex((item) => item.url === link.url) === index,
  );
}

function producedItems(output: Record<string, unknown>) {
  const items: { operation: string; label: string; detail: string }[] = [];
  const plan = record(output["plan"]);
  if (Array.isArray(plan?.["changes"])) {
    for (const raw of plan["changes"]) {
      const change = record(raw);
      if (!change) continue;
      items.push({
        operation: String(change["operation"] ?? change["action"] ?? "plan"),
        label: String(change["path"] ?? change["resource"] ?? "Resource"),
        detail: String(change["type"] ?? change["count"] ?? "Planned change"),
      });
    }
  }
  for (const key of ["delivery", "pipeline", "deployment", "aws_deployment", "aws_stack"]) {
    const item = record(output[key]);
    if (!item) continue;
    items.push({
      operation: key.replaceAll("_", " "),
      label: String(item["stack_name"] ?? item["repository"] ?? item["status"] ?? key),
      detail: String(
        item["result"] ?? item["stack_status"] ?? item["branch"] ?? "Evidence persisted",
      ),
    });
  }
  return items;
}

function duration(node: NodeRun) {
  if (!node.started_at) return "Not started";
  const end = node.finished_at ? new Date(node.finished_at).getTime() : Date.now();
  const seconds = Math.max(0, Math.round((end - new Date(node.started_at).getTime()) / 1000));
  return `${seconds}s`;
}

function filteredInputs(node: NodeRun, definition?: GoldenPathNode) {
  if (!definition?.input_keys?.length) return node.input;
  return Object.fromEntries(
    definition.input_keys.filter((key) => key in node.input).map((key) => [key, node.input[key]]),
  );
}

function providerSnapshot(output: Record<string, unknown>) {
  const evidence =
    record(output["aws_stack"]) ??
    record(output["aws_deployment"]) ??
    record(output["pipeline"]) ??
    record(output["deployment"]) ??
    record(output["delivery"]);
  if (!evidence) return null;
  const importantKeys = [
    "status",
    "stack_status",
    "result",
    "stack_name",
    "build_number",
    "branch",
    "commit_hash",
    "namespace",
    "failure_reason",
    "status_reason",
  ];
  const facts = importantKeys.flatMap((key) =>
    evidence[key] === undefined || evidence[key] === null
      ? []
      : [{ label: key.replaceAll("_", " "), value: String(evidence[key]) }],
  );
  const records = ["observations", "events", "resources", "stack_resources", "outputs"].flatMap(
    (key) => {
      const value = key === "observations" ? output[key] : evidence[key];
      if (Array.isArray(value)) return value.map((item) => ({ group: key, value: item }));
      if (record(value)) return [{ group: key, value }];
      return [];
    },
  );
  return { facts, records };
}

function displayField(value: unknown) {
  if (value === null || value === undefined || value === "") return "Not provided";
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function fieldLabel(key: string) {
  return key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function stepErrorMessage(node: NodeRun) {
  const detail = node.error_details?.["message"];
  const message = typeof detail === "string" ? detail : (node.error ?? "The step failed.");
  return /ValueOps capability execution failed: HTTP 502/i.test(message)
    ? "ValueOps could not complete this step. The tool did not provide a clear reason."
    : presentationText(message);
}

function nextCheck(node: NodeRun, definition?: GoldenPathNode) {
  const message = stepErrorMessage(node).toLowerCase();
  if (/not found|invalid.*name/.test(message))
    return "Check the exact resource name and namespace, then run this step again.";
  if (/forbidden|permission|unauthorized/.test(message))
    return "Ask a platform administrator to check the agent's access to this resource.";
  if (/timeout|connection|unavailable/.test(message))
    return "Check the provider connection and retry when the service is available.";
  if (
    /taskrun|pipelinerun|tekton/.test(
      `${definition?.capability_id ?? ""} ${definition?.action ?? ""}`,
    )
  )
    return "Confirm the resource is a TaskRun or PipelineRun as required by this action, and verify its exact name and namespace.";
  return "Review the inputs below. If they are correct, share the troubleshooting ID with your platform team.";
}

function StepDrawer({
  node,
  definition,
  approval,
  onClose,
}: {
  node: NodeRun;
  definition?: GoldenPathNode;
  approval?: PlatformApproval;
  onClose: () => void;
}) {
  const activity = toolActivity(node.output);
  const produced = producedItems(node.output);
  const links = externalLinks(node.output);
  const metadata = record(node.output["metadata"]);
  const taskId = node.output["task_id"];
  const sessionId = metadata?.["orchestrator_session_id"];
  const correlationId = node.output["correlationId"] ?? node.error_details?.["correlationId"];
  const snapshot = providerSnapshot(node.output);
  const visibleInputs = filteredInputs(node, definition);
  const inputFields = Object.entries(record(redact(visibleInputs)) ?? {});
  return (
    <aside className="fixed bottom-6 right-6 top-24 z-[210] w-[480px] max-w-[calc(100%-3rem)] overflow-y-auto rounded-3xl border border-white/70 bg-white/80 p-5 shadow-[0_24px_70px_rgba(30,41,59,.20)] backdrop-blur-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Pill variant={tone(node.status)}>{node.status.replaceAll("_", " ")}</Pill>
          <h2 className="mt-2 text-base font-semibold">{node.label}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {node.status === "succeeded"
              ? "This step completed and saved its result."
              : node.status === "failed"
                ? "This step stopped before completing."
                : "This step is still in progress."}
          </p>
        </div>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close step details">
          <X className="size-4" />
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        <div className="rounded-xl border border-border bg-white/55 p-2.5">
          <p className="text-[9px] text-muted-foreground">Executor</p>
          <p className="mono mt-1 text-[10px]">{executorLabel(node, definition)}</p>
        </div>
        <div className="rounded-xl border border-border bg-white/55 p-2.5">
          <p className="text-[9px] text-muted-foreground">Action</p>
          <p className="mono mt-1 truncate text-[10px]">{definition?.action ?? "platform step"}</p>
        </div>
        <div className="rounded-xl border border-border bg-white/55 p-2.5">
          <p className="text-[9px] text-muted-foreground">Duration</p>
          <p className="mono mt-1 text-[10px]">{duration(node)}</p>
        </div>
        <div className="rounded-xl border border-border bg-white/55 p-2.5">
          <p className="text-[9px] text-muted-foreground">Attempts</p>
          <p className="mono mt-1 text-[10px]">{node.attempt}</p>
        </div>
      </div>

      {taskId || sessionId || correlationId ? (
        <details className="mt-4 rounded-xl border border-info/20 bg-info/5 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-info">
            Troubleshooting IDs
          </summary>
          {taskId ? (
            <p className="mono mt-2 break-all text-[9px] text-muted-foreground">
              agent task: {String(taskId)}
            </p>
          ) : null}
          {sessionId ? (
            <p className="mono mt-1 break-all text-[9px] text-muted-foreground">
              orchestrator session: {String(sessionId)}
            </p>
          ) : null}
          {correlationId ? (
            <p className="mono mt-1 break-all text-[9px] text-muted-foreground">
              correlation: {String(correlationId)}
            </p>
          ) : null}
          <p className="mt-2 text-[9px] text-muted-foreground">
            Share these IDs with your platform team if the step failed.
          </p>
        </details>
      ) : null}

      {approval ? (
        <a
          href={`/approvals?approvalId=${encodeURIComponent(approval.id)}`}
          className="mt-4 flex items-center justify-between rounded-xl border border-warning/30 bg-warning/8 p-3 text-xs font-semibold text-warning"
        >
          Review required approval <ExternalLink className="size-3.5" />
        </a>
      ) : null}

      {snapshot ? (
        <section className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[10px] font-semibold uppercase tracking-wide text-primary">
              Live {providerLabel(definition)} state
            </h3>
            {node.output["polling"] ? <Pill variant="info">auto-refreshing</Pill> : null}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {snapshot.facts.map((fact) => (
              <div key={fact.label} className="rounded-lg border border-white/70 bg-white/55 p-2">
                <p className="text-[8px] uppercase text-muted-foreground">{fact.label}</p>
                <p className="mono mt-1 break-all text-[9px] font-semibold">{fact.value}</p>
              </div>
            ))}
          </div>
          {snapshot.records.length ? (
            <div className="mt-3 space-y-1.5">
              {snapshot.records.slice(0, 8).map((item, index) => (
                <div
                  key={`${item.group}-${index}`}
                  className="rounded-lg border border-white/70 bg-white/55 p-2"
                >
                  <p className="mono text-[8px] uppercase text-primary">{item.group}</p>
                  <p className="mono mt-1 break-all text-[9px] text-muted-foreground">
                    {typeof item.value === "string" ? item.value : JSON.stringify(item.value)}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {node.error ? (
        <section className="mt-5 rounded-xl border border-destructive/30 bg-destructive/8 p-4">
          <h3 className="text-sm font-semibold text-destructive">Why this step failed</h3>
          <p className="mt-2 text-sm leading-5 text-foreground">{stepErrorMessage(node)}</p>
          <p className="mt-3 text-xs font-semibold text-foreground">What to check next</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {nextCheck(node, definition)}
          </p>
        </section>
      ) : null}

      <section className="mt-5">
        <h3 className="flex items-center gap-2 text-xs font-semibold">
          <TerminalSquare className="size-3.5 text-primary" /> Execution activity
        </h3>
        <div className="mt-3 space-y-0">
          <div className="relative border-l-2 border-info/25 pb-4 pl-5">
            <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-info" />
            <p className="text-[11px] font-semibold">Node started</p>
            <p className="mono mt-1 text-[9px] text-muted-foreground">
              {node.started_at ? new Date(node.started_at).toLocaleString() : "Waiting to start"}
            </p>
          </div>
          {activity.map((item, index) => (
            <div
              key={`${String(item["label"])}-${index}`}
              className="relative border-l-2 border-primary/25 pb-4 pl-5"
            >
              <span className="absolute -left-[5px] top-1 size-2 rounded-full bg-primary" />
              <p className="text-[11px] font-semibold">
                {String(item["label"] ?? "Tool activity")}
              </p>
              <p className="mono mt-1 text-[9px] text-muted-foreground">
                <MetaList
                  items={[item["provider"], item["tool"], item["action"]]
                    .filter(Boolean)
                    .map(String)}
                />
              </p>
              {item["purpose"] ? (
                <p className="mt-1 text-[9px] leading-4 text-muted-foreground">
                  {String(item["purpose"])}
                </p>
              ) : null}
              {item["parameters"] ? (
                <details className="mt-2 rounded-lg border border-border bg-muted/35 p-2">
                  <summary className="cursor-pointer text-[9px] text-primary">Parameters</summary>
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-[9px] text-muted-foreground">
                    {JSON.stringify(redact(item["parameters"]), null, 2)}
                  </pre>
                </details>
              ) : null}
            </div>
          ))}
          <div
            className={cn(
              "relative border-l-2 pl-5",
              node.status === "failed" ? "border-destructive/25" : "border-success/25",
            )}
          >
            <span
              className={cn(
                "absolute -left-[5px] top-1 size-2 rounded-full",
                node.status === "failed" ? "bg-destructive" : "bg-success",
              )}
            />
            <p className="text-[11px] font-semibold">
              {node.status === "failed"
                ? "Step failed"
                : node.finished_at
                  ? "Step completed"
                  : "Waiting for result"}
            </p>
            <p className="mono mt-1 text-[9px] text-muted-foreground">
              {node.finished_at
                ? new Date(node.finished_at).toLocaleString()
                : "Awaiting completion"}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h3 className="flex items-center gap-2 text-xs font-semibold">
          <Wrench className="size-3.5 text-primary" /> Inputs and parameters
        </h3>
        <div className="mt-2 space-y-2">
          {inputFields.length ? (
            inputFields.map(([key, value]) => (
              <div key={key} className="rounded-xl border border-border bg-white/55 p-3">
                <p className="text-[11px] font-semibold text-muted-foreground">{fieldLabel(key)}</p>
                <p className="mt-1 whitespace-pre-wrap break-all text-sm text-foreground">
                  {displayField(redact(value, key))}
                </p>
              </div>
            ))
          ) : (
            <p className="text-xs text-muted-foreground">This step has no inputs.</p>
          )}
        </div>
      </section>

      {node.status === "succeeded" ? (
        <section className="mt-6">
          <h3 className="text-sm font-semibold">Output</h3>
          <p className="mt-1 text-xs text-muted-foreground">What this step returned</p>
          <div className="mt-3">
            <ReadableOutput output={node.output} />
          </div>
        </section>
      ) : null}

      {produced.length ? (
        <section className="mt-6">
          <h3 className="text-xs font-semibold">What was planned or produced</h3>
          <div className="mt-2 space-y-2">
            {produced.map((item, index) => (
              <div
                key={`${item.label}-${index}`}
                className="rounded-xl border border-border bg-white/55 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="mono text-[10px] font-semibold">{item.label}</p>
                  <Pill variant="info">{item.operation}</Pill>
                </div>
                <p className="mt-1 text-[9px] text-muted-foreground">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {links.length ? (
        <section className="mt-6">
          <h3 className="text-xs font-semibold">External resources</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {links.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white/55 px-3 py-2 text-[10px] text-primary hover:underline"
              >
                {link.label} <ExternalLink className="size-3" />
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {node.artifacts.length ? (
        <section className="mt-5">
          <h3 className="text-xs font-semibold">Artifacts</h3>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-muted/35 p-3 text-[9px] text-muted-foreground">
            {JSON.stringify(redact(node.artifacts), null, 2)}
          </pre>
        </section>
      ) : null}

      <details className="mt-6 rounded-xl border border-border p-3">
        <summary className="cursor-pointer text-[10px] font-semibold text-primary">
          Raw evidence and logs
        </summary>
        {node.error_details ? (
          <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap bg-muted/35 p-2 text-[10px] text-muted-foreground">
            {JSON.stringify(redact(node.error_details), null, 2)}
          </pre>
        ) : null}
        {node.logs ? (
          <pre className="mt-3 whitespace-pre-wrap text-[9px] text-muted-foreground">
            {presentationText(node.logs)}
          </pre>
        ) : null}
        <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap bg-muted/35 p-2 text-[9px] text-muted-foreground">
          {JSON.stringify(redact(node.output), null, 2)}
        </pre>
      </details>
    </aside>
  );
}

function graph(run: PlatformRun, onSelect: (nodeId: string) => void) {
  const definitions = run.workflow_definition?.nodes ?? [];
  const byKey = new Map(definitions.map((node) => [node.key, node]));
  const runByKey = new Map(run.node_runs.map((node) => [node.node_key, node]));
  const levels = new Map<string, number>();
  const levelFor = (key: string): number => {
    const cached = levels.get(key);
    if (cached !== undefined) return cached;
    const definition = byKey.get(key);
    const level = definition?.depends_on.length
      ? Math.max(...definition.depends_on.map(levelFor)) + 1
      : 0;
    levels.set(key, level);
    return level;
  };
  const counts = new Map<number, number>();
  const nodes: RunCanvasNode[] = run.node_runs.map((node) => {
    const definition = byKey.get(node.node_key);
    const level = levelFor(node.node_key);
    const index = counts.get(level) ?? 0;
    counts.set(level, index + 1);
    return {
      id: node.id,
      type: "runNode",
      position: { x: level * 310, y: index * 150 },
      data: { run: node, ...(definition ? { definition } : {}), onSelect },
    };
  });
  const edges: Edge[] = definitions.flatMap((definition) =>
    definition.depends_on.flatMap((dependency) => {
      const source = runByKey.get(dependency);
      const target = runByKey.get(definition.key);
      if (!source || !target) return [];
      const color =
        target.status === "failed"
          ? "#dc4c4c"
          : source.status === "succeeded"
            ? "#22a06b"
            : "#8aa1b4";
      return [
        {
          id: `${source.id}-${target.id}`,
          source: source.id,
          target: target.id,
          type: "smoothstep",
          label:
            definition.kind === "approval"
              ? "policy + exact plan"
              : definition.kind === "monitor"
                ? "deployment reference"
                : definition.action?.startsWith("apply_") ||
                    definition.action?.startsWith("prepare_")
                  ? "approved digest"
                  : "verified output",
          labelStyle: { fill: "#64748b", fontSize: 9, fontFamily: "monospace" },
          labelBgStyle: { fill: "rgba(255,255,255,.82)" },
          labelBgPadding: [5, 3] as [number, number],
          labelBgBorderRadius: 6,
          animated: target.status === "running",
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
          style: { stroke: color, strokeWidth: 2 },
        },
      ];
    }),
  );
  return { nodes, edges };
}

function RunGraph({ run, approvals }: { run: PlatformRun; approvals: PlatformApproval[] }) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const flow = useMemo(() => graph(run, setSelectedNodeId), [run]);
  const selectedNode = run.node_runs.find((node) => node.id === selectedNodeId);
  const definition = selectedNode
    ? run.workflow_definition?.nodes.find((node) => node.key === selectedNode.node_key)
    : undefined;
  const approval = selectedNode
    ? approvals.find((item) => item.node_run_id === selectedNode.id)
    : undefined;
  return (
    <div className="relative h-[560px] overflow-hidden rounded-3xl border border-white/65 bg-white/25 shadow-[inset_0_1px_0_white,0_16px_45px_rgba(30,41,59,.08)]">
      <ReactFlow<RunCanvasNode, Edge>
        nodes={flow.nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        fitView
        fitViewOptions={{ padding: 0.25 }}
        minZoom={0.25}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#a7b8c6" />
        <Controls showInteractive={false} />
      </ReactFlow>
      {selectedNode ? (
        <StepDrawer
          node={selectedNode}
          {...(definition ? { definition } : {})}
          {...(approval ? { approval } : {})}
          onClose={() => setSelectedNodeId(null)}
        />
      ) : null}
    </div>
  );
}

export function RunVisualization(props: { run: PlatformRun; approvals: PlatformApproval[] }) {
  return (
    <ReactFlowProvider>
      <RunGraph {...props} />
    </ReactFlowProvider>
  );
}
