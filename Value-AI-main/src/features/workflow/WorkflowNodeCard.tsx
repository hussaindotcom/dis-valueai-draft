import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, Plus } from "lucide-react";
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
        "group relative w-64 cursor-pointer rounded-md border bg-[#171b22] px-3 py-3 text-left shadow-sm transition-colors",
        selected
          ? "border-[#4e89c7] ring-1 ring-[#4e89c7]/30"
          : "border-[#353c47] hover:border-[#526070]",
      )}
    >
      <Handle
        id="input"
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-[#11151a] !bg-[#8b96a5] transition-colors group-hover:!bg-[#75a7dc]"
      />
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded border border-[#39424f] bg-[#222832] text-[#dbe5ef]">
          <ProviderIcon
            icon={data.icon}
            logoPath={data.logoPath}
            logoUrl={data.logoUrl}
            label={data.providerLabel}
            className="size-4.5 object-contain"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-[#edf1f7]">
            {data.providerLabel}
          </span>
          <span className="mt-0.5 block truncate text-[10px] text-[#91a0b1]">
            {data.categoryLabel}
          </span>
          <span className="mono mt-1 block truncate text-[9px] text-[#687585]">
            {data.nodeType}
          </span>
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-[#2c333d] pt-2">
        <span className="flex items-center gap-1 text-[9px] font-medium text-[#78b99a]">
          <Check className="size-3" /> Configured
        </span>
        <button
          type="button"
          className="nodrag nopan grid size-6 place-items-center rounded border border-[#3a4d61] bg-[#203043] text-[#82b3e4] hover:border-[#608bb8] hover:bg-[#273b51]"
          aria-label={`Add node after ${data.providerLabel}`}
          onClick={(event) => {
            event.stopPropagation();
            actions.addNextNode(id);
          }}
        >
          <Plus className="size-3.5" />
        </button>
      </div>
      <Handle
        id="output"
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-[#11151a] !bg-[#5f92c9] transition-colors group-hover:!bg-[#82b6ee]"
      />
    </div>
  );
}
