import { Handle, Position, type NodeProps } from "@xyflow/react";
import { CheckCircle2, Pin, PinOff, Trash2, XCircle } from "lucide-react";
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
        "workflow-node group relative w-44 cursor-pointer rounded-2xl p-px text-left",
        data.configurationStatus === "configured"
          ? "workflow-node--configured"
          : "workflow-node--pending",
        data.isConnected && "workflow-node--connected",
        data.hasOutgoingConnection && "workflow-node--handoff-complete",
        data.isTransferringGlow && "workflow-node--transferring",
        data.runStatus && `workflow-node--run-${data.runStatus}`,
        data.isLocked && "cursor-default",
        selected && "workflow-node--selected",
      )}
    >
      <span className="workflow-node__orbit" aria-hidden="true" />
      <span className="workflow-node__handoff" aria-hidden="true" />
      <Handle
        id="input"
        type="target"
        position={Position.Left}
        className="!z-10 !size-2.5 !border-2 !border-white/70 !shadow-sm transition-all group-hover:!scale-125"
      />
      <div className="workflow-node__glass flex min-w-0 items-center gap-2.5 rounded-[15px] px-3 py-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/55 bg-white/30 text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,.75),0_5px_12px_rgba(30,41,59,.08)]">
          <ProviderIcon
            icon={data.icon}
            logoPath={data.logoPath}
            logoUrl={data.logoUrl}
            label={data.providerLabel}
            className={cn(
              "size-4.5 object-contain transition-all duration-500",
              data.isConnected ? "provider-logo--connected" : "provider-logo--disconnected",
            )}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-800">
            {data.providerLabel}
          </span>
        </span>
      </div>
      {data.runStatus === "succeeded" || data.runStatus === "failed" ? (
        <span
          className={cn(
            "metal-badge absolute -bottom-3 right-2 z-20 flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide",
            data.runStatus === "succeeded" ? "!text-emerald-700" : "!text-red-700",
          )}
        >
          {data.runStatus === "succeeded" ? (
            <CheckCircle2 className="size-2.5" />
          ) : (
            <XCircle className="size-2.5" />
          )}
          {data.runStatus === "succeeded" ? "Success" : "Failed"}
        </span>
      ) : null}
      {!data.isLocked ? (
        <button
          type="button"
          className={cn(
            "nodrag nopan absolute -top-9 left-2 z-10 grid size-7 place-items-center rounded-full border border-white/65 bg-white/90 text-slate-500 shadow-sm hover:text-blue-700",
            data.layoutPinned ? "opacity-100 text-blue-700" : "opacity-0 group-hover:opacity-100",
          )}
          aria-label={
            data.layoutPinned ? `Unpin ${data.providerLabel}` : `Pin ${data.providerLabel}`
          }
          title={data.layoutPinned ? "Unpin position" : "Keep position when tidying"}
          onClick={(event) => {
            event.stopPropagation();
            actions.togglePin(id);
          }}
        >
          {data.layoutPinned ? <Pin className="size-3.5" /> : <PinOff className="size-3.5" />}
        </button>
      ) : null}
      {!data.isLocked ? (
        <button
          type="button"
          className="nodrag nopan absolute -top-9 right-2 z-10 grid size-7 translate-y-2 place-items-center rounded-full border border-white/65 bg-white/55 text-slate-500 opacity-0 shadow-[inset_0_1px_0_white,0_5px_15px_rgba(15,23,42,.15)] backdrop-blur-xl transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:!scale-110 hover:border-red-300 hover:text-destructive"
          aria-label={`Delete ${data.providerLabel}`}
          onClick={(event) => {
            event.stopPropagation();
            actions.deleteNode(id);
          }}
        >
          <Trash2 className="size-3.5" />
        </button>
      ) : null}
      <Handle
        id="output"
        type="source"
        position={Position.Right}
        className="!z-10 !size-2.5 !border-2 !border-white/70 !shadow-sm transition-all group-hover:!scale-125"
      />
    </div>
  );
}
