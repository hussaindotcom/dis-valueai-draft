import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { workflowCatalog } from "./catalog";
import { ProviderIcon } from "./ProviderIcon";
import type {
  CatalogBranch,
  OrchestratorCategoryDefinition,
  ProviderNodeDefinition,
} from "./types";
import { WorkflowIcon } from "./workflow-icons";

function providerMatches(provider: ProviderNodeDefinition, query: string) {
  return [
    provider.label,
    provider.id,
    provider.nodeType,
    provider.description,
    provider.categoryLabel,
    provider.plane,
    ...provider.keywords,
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function filterCategory(category: OrchestratorCategoryDefinition, query: string) {
  if (!query) return category;
  const categoryMatches = [
    category.label,
    category.id,
    category.description,
    category.plane,
    ...category.keywords,
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
  const providers = categoryMatches
    ? category.providers
    : category.providers.filter((provider) => providerMatches(provider, query));
  return providers.length ? { ...category, providers } : null;
}

function filterBranch(branch: CatalogBranch, query: string): CatalogBranch | null {
  if (!query) return branch;
  const categories = branch.categories
    ?.map((category) => filterCategory(category, query))
    .filter((category): category is OrchestratorCategoryDefinition => category !== null);
  const children = branch.children
    ?.map((child) => filterBranch(child, query))
    .filter((child): child is CatalogBranch => child !== null);
  if (!categories?.length && !children?.length) return null;
  return {
    ...branch,
    ...(categories?.length ? { categories } : {}),
    ...(children?.length ? { children } : {}),
  };
}

function ProviderOption({
  provider,
  onSelect,
}: {
  provider: ProviderNodeDefinition;
  onSelect: (provider: ProviderNodeDefinition) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(provider)}
      className="group flex w-full items-center gap-2.5 border-b border-[#272d35] py-2.5 pl-9 pr-3 text-left hover:bg-[#222831]"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded border border-[#343c48] bg-[#252b34] text-[#d7e0ea] group-hover:border-[#527aa6]">
        <ProviderIcon
          icon={provider.icon}
          logoPath={provider.logoPath}
          logoUrl={provider.logoUrl}
          label={provider.label}
          className="size-3.5 object-contain"
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-medium text-[#e2e7ed]">
          {provider.label}
        </span>
        <span className="mono block truncate text-[9px] text-[#737f8f]">{provider.id}</span>
      </span>
    </button>
  );
}

function CatalogCategory({
  category,
  forceOpen,
  onSelect,
}: {
  category: OrchestratorCategoryDefinition;
  forceOpen: boolean;
  onSelect: (provider: ProviderNodeDefinition) => void;
}) {
  const [open, setOpen] = useState(false);
  const expanded = forceOpen || open;
  return (
    <div className="border-b border-[#2b3038]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-[#20252d]"
      >
        {expanded ? (
          <ChevronDown className="size-3.5 shrink-0 text-[#7d8897]" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0 text-[#7d8897]" />
        )}
        <span className="grid size-6 shrink-0 place-items-center rounded border border-[#343c48] bg-[#222831] text-[#78a7d8]">
          <WorkflowIcon name={category.icon} className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-medium text-[#dce2e9]">
            {category.label}
          </span>
          <span className="text-[9px] text-[#6f7a89]">
            {category.providers.length} provider{category.providers.length === 1 ? "" : "s"}
          </span>
        </span>
      </button>
      {expanded ? (
        <div className="border-t border-[#272d35] bg-[#14181e]">
          {category.providers.map((provider) => (
            <ProviderOption key={provider.id} provider={provider} onSelect={onSelect} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function CatalogSection({
  branch,
  depth,
  forceOpen,
  onSelect,
}: {
  branch: CatalogBranch;
  depth: number;
  forceOpen: boolean;
  onSelect: (provider: ProviderNodeDefinition) => void;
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
              onSelect={onSelect}
            />
          ))}
          {branch.categories?.map((category) => (
            <CatalogCategory
              key={category.id}
              category={category}
              forceOpen={forceOpen}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AddNodePanel({
  onSelectProvider,
  onClose,
}: {
  onSelectProvider: (provider: ProviderNodeDefinition) => void;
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
    <aside className="flex h-full min-h-0 w-[340px] shrink-0 flex-col border-l border-[#303640] bg-[#171b21]">
      <div className="flex items-start border-b border-[#303640] px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[#f2f5f8]">Add Node</h2>
          <p className="mt-0.5 text-[11px] text-[#7f8997]">Select a provider to configure</p>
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
            placeholder="Search categories or providers..."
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
              onSelect={onSelectProvider}
            />
          ))
        ) : (
          <p className="px-4 py-8 text-center text-xs text-[#788392]">
            No providers match “{query}”.
          </p>
        )}
      </ScrollArea>
    </aside>
  );
}
