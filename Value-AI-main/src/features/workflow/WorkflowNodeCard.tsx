import { Handle, Position, type NodeProps } from "@xyflow/react";

import { cn } from "@/lib/utils";
import type { WorkflowNode } from "./types";
import { WorkflowIcon } from "./workflow-icons";

export function WorkflowNodeCard({ data, selected }: NodeProps<WorkflowNode>) {
  return (
    <div
      className={cn(
        "group relative w-60 rounded-md border bg-[#171b22] px-3 py-3 text-left shadow-sm transition-colors",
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
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded border border-[#39424f] bg-[#222832] text-[#80aee0]">
          {data.officialLogoPath ? (
            <img src={data.officialLogoPath} alt="" className="size-4 object-contain" />
          ) : (
            <WorkflowIcon name={data.icon} className="size-4" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-medium text-[#edf1f7]">{data.label}</span>
          <span className="mono mt-0.5 block truncate text-[9px] text-[#7f8998]">
            {data.technicalType}
          </span>
        </span>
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
