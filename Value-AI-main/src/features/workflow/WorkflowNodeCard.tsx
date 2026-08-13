import { Handle, Position, type NodeProps } from "@xyflow/react";
import { AlertCircle, Check, Plus, Trash2 } from "lucide-react";
import { useContext } from "react";

import { cn } from "@/lib/utils";
import { ProviderIcon } from "./ProviderIcon";
import type { WorkflowNode } from "./types";
import { WorkflowNodeActionsContext } from "./workflow-node-context";

export function WorkflowNodeCard({ id, data, selected }: NodeProps<WorkflowNode>) {
  const actions = useContext(WorkflowNodeActionsContext);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => actions.editNode(id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") actions.editNode(id);
      }}
      className={cn(
        "group relative w-64 cursor-pointer rounded-md border bg-card px-3 py-3 text-left shadow-sm transition-colors",
        selected
          ? "border-primary ring-1 ring-primary/20"
          : "border-border hover:border-border-strong",
      )}
    >
      <Handle
        id="input"
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-background !bg-border-strong transition-colors group-hover:!bg-primary"
      />
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded border border-border bg-muted text-foreground">
          <ProviderIcon
            icon={data.icon}
            logoPath={data.logoPath}
            logoUrl={data.logoUrl}
            label={data.providerLabel}
            className="size-4.5 object-contain"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">
            {data.providerLabel}
          </span>
          <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">
            {data.categoryLabel}
          </span>
          <span className="mono mt-1 block truncate text-[9px] text-muted-foreground/80">
            {data.nodeType}
          </span>
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
        <span
          className={cn(
            "flex items-center gap-1 text-[9px] font-medium",
            data.configurationStatus === "configured" ? "text-success" : "text-amber-600",
          )}
        >
          {data.configurationStatus === "configured" ? (
            <Check className="size-3" />
          ) : (
            <AlertCircle className="size-3" />
          )}
          {data.configurationStatus === "configured" ? "Configured" : "Needs configuration"}
        </span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            className="nodrag nopan grid size-6 place-items-center rounded border border-border text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Delete ${data.providerLabel}`}
            onClick={(event) => {
              event.stopPropagation();
              actions.deleteNode(id);
            }}
          >
            <Trash2 className="size-3" />
          </button>
          <button
            type="button"
            className="nodrag nopan grid size-6 place-items-center rounded border border-primary/30 bg-primary/8 text-primary hover:border-primary/55 hover:bg-primary/12"
            aria-label={`Add node after ${data.providerLabel}`}
            onClick={(event) => {
              event.stopPropagation();
              actions.addNextNode(id);
            }}
          >
            <Plus className="size-3.5" />
          </button>
        </span>
      </div>
      <Handle
        id="output"
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-background !bg-primary transition-colors group-hover:!bg-primary/80"
      />
    </div>
  );
}
