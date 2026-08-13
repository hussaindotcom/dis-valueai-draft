import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { workflowCatalog } from "./catalog";
import type { CatalogBranch, CatalogNode } from "./types";
import { WorkflowIcon } from "./workflow-icons";

function matchesNode(node: CatalogNode, query: string) {
  const haystack = [
    node.label,
    node.technicalType,
    node.category,
    node.plane,
    node.description,
    ...node.keywords,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function filterBranch(branch: CatalogBranch, query: string): CatalogBranch | null {
  if (!query) return branch;
  const nodes = branch.nodes?.filter((node) => matchesNode(node, query));
  const children = branch.children
    ?.map((child) => filterBranch(child, query))
    .filter((child): child is CatalogBranch => child !== null);
  if (!nodes?.length && !children?.length) return null;
  return {
    ...branch,
    ...(nodes?.length ? { nodes } : {}),
    ...(children?.length ? { children } : {}),
  };
}

function CatalogSection({
  branch,
  depth,
  forceOpen,
  onAdd,
}: {
  branch: CatalogBranch;
  depth: number;
  forceOpen: boolean;
  onAdd: (item: CatalogNode) => void;
}) {
  const [open, setOpen] = useState(true);
  const expanded = forceOpen || open;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex w-full items-center gap-2 border-b border-[#2b3038] px-3 py-2.5 text-left text-[11px] font-semibold tracking-wide text-[#c7ced8] hover:bg-[#20252d]",
          depth === 0 && "text-[10px] tracking-[0.16em] text-[#8291a4]",
        )}
      >
        {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        <WorkflowIcon name={branch.icon} className="size-3.5 text-[#78a7d8]" />
        {branch.label}
      </button>
      {expanded ? (
        <div className={cn(depth > 0 && "ml-3 border-l border-[#2c333d]")}>
          {branch.children?.map((child) => (
            <CatalogSection
              key={child.id}
              branch={child}
              depth={depth + 1}
              forceOpen={forceOpen}
              onAdd={onAdd}
            />
          ))}
          {branch.nodes?.map((node) => (
            <button
              key={node.technicalType}
              type="button"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData("application/value-ai-node", node.technicalType);
                event.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => onAdd(node)}
              className="group flex w-full items-center gap-2.5 border-b border-[#272d35] px-3 py-2.5 text-left hover:bg-[#222831]"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded border border-[#343c48] bg-[#252b34] text-[#82acd8] group-hover:border-[#527aa6]">
                <WorkflowIcon name={node.icon} className="size-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-medium text-[#e2e7ed]">
                  {node.label}
                </span>
                <span className="mono block truncate text-[9px] text-[#737f8f]">
                  {node.technicalType}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AddNodePanel({
  onAdd,
  onClose,
}: {
  onAdd: (item: CatalogNode) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const catalog = useMemo(
    () =>
      workflowCatalog
        .map((branch) => filterBranch(branch, normalizedQuery))
        .filter((branch): branch is CatalogBranch => branch !== null),
    [normalizedQuery],
  );

  return (
    <aside className="flex h-full min-h-0 w-[310px] shrink-0 flex-col border-l border-[#303640] bg-[#171b21]">
      <div className="flex items-start border-b border-[#303640] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[#f2f5f8]">Add Node</h2>
          <p className="mt-0.5 text-[11px] text-[#7f8997]">Select a component to add to canvas</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Add Node panel"
          className="rounded p-1 text-[#8d97a5] hover:bg-[#272d36] hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="border-b border-[#303640] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#768191]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search nodes..."
            className="h-8 border-[#343b45] bg-[#11151a] pl-8 text-xs text-[#e8edf3] shadow-none placeholder:text-[#667181]"
          />
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {catalog.length ? (
          catalog.map((branch) => (
            <CatalogSection
              key={branch.id}
              branch={branch}
              depth={0}
              forceOpen={Boolean(normalizedQuery)}
              onAdd={onAdd}
            />
          ))
        ) : (
          <p className="px-4 py-8 text-center text-xs text-[#788392]">No nodes match “{query}”.</p>
        )}
      </ScrollArea>
    </aside>
  );
}
