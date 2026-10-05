import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { workflowCatalog as defaultWorkflowCatalog } from "./catalog";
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
  if (!category.providers.length) return null;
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
  const isExecutable = Boolean(provider.runtime);
  const discoveredStatus = provider.discovered
    ? [
        provider.capabilityVersion,
        provider.riskLevel ? `${provider.riskLevel} risk` : undefined,
        provider.availability,
        provider.approvalRequired ? "approval" : undefined,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <button
      type="button"
      onClick={() => {
        if (isExecutable) onSelect(provider);
      }}
      disabled={!isExecutable}
      title={
        isExecutable
          ? `Configure ${provider.label}${
              provider.capabilityVersion ? ` ${provider.capabilityVersion}` : ""
            }${provider.capabilityDigest ? ` (${provider.capabilityDigest})` : ""}`
          : provider.discovered
            ? `${provider.label} was discovered successfully. ${provider.availabilityReason ?? "Availability has not been reported."} Its Orchestra execution contract is not enabled yet.`
            : `${provider.label} requires its backend connector before it can be added to an executable workflow.`
      }
      className={cn(
        "glass-option group mx-2 my-1 flex w-[calc(100%-1rem)] items-center gap-2.5 rounded-xl border border-white/45 py-2.5 pl-7 pr-3 text-left transition-all duration-300",
        isExecutable
          ? "hover:-translate-y-0.5 hover:border-white/80 hover:bg-white/40"
          : "cursor-not-allowed opacity-60",
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/60 bg-white/35 text-foreground shadow-[inset_0_1px_0_white,0_4px_10px_rgba(15,23,42,.07)] group-hover:border-white/90">
        <ProviderIcon
          icon={provider.icon}
          logoPath={provider.logoPath}
          logoUrl={provider.logoUrl}
          label={provider.label}
          className="size-3.5 object-contain"
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-medium text-foreground">
          {provider.label}
        </span>
        <span className="mono flex items-center gap-1.5 truncate text-[9px] text-muted-foreground">
          {provider.discovered
            ? (discoveredStatus ?? provider.id)
            : isExecutable
              ? provider.id
              : "Connector required"}
        </span>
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
  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);
  const expanded = open;

  return (
    <div className="mx-2 my-1 overflow-hidden rounded-2xl border border-white/45 bg-white/16 shadow-[inset_0_1px_0_rgba(255,255,255,.7),0_8px_20px_rgba(30,41,59,.07)]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left transition-all duration-300 hover:bg-white/35"
      >
        {expanded ? (
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className="grid size-6 shrink-0 place-items-center rounded-lg border border-white/55 bg-white/30 text-primary shadow-inner">
          <WorkflowIcon name={category.icon} className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] font-medium text-foreground">
            {category.label}
          </span>
          <span className="text-[9px] text-muted-foreground">
            {category.providers.length} item{category.providers.length === 1 ? "" : "s"}
          </span>
        </span>
      </button>
      <div className={cn("smooth-collapse", expanded && "smooth-collapse--open")}>
        <div className="min-h-0 border-t border-white/40 bg-white/12">
          {category.providers.map((provider) => (
            <ProviderOption key={provider.id} provider={provider} onSelect={onSelect} />
          ))}
        </div>
      </div>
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
  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);
  const expanded = open;

  if (branch.flattenCategories) {
    return (
      <div className={cn(depth === 0 && "py-1")}>
        {branch.categories?.map((category) => (
          <CatalogCategory
            key={category.id}
            category={category}
            forceOpen={forceOpen}
            onSelect={onSelect}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={cn(depth === 0 && "py-1")}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={expanded}
        className={cn(
          "mx-2 flex w-[calc(100%-1rem)] items-center gap-2 rounded-xl border border-transparent px-3 py-2.5 text-left text-[11px] font-semibold tracking-wide text-foreground/80 transition-all duration-300 hover:border-white/45 hover:bg-white/30",
          depth === 0 && "text-[10px] tracking-[0.16em] text-muted-foreground",
        )}
      >
        {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        <WorkflowIcon name={branch.icon} className="size-3.5 text-primary" />
        {branch.label}
      </button>
      <div className={cn("smooth-collapse", expanded && "smooth-collapse--open")}>
        <div className={cn("ml-3 min-h-0 border-l border-primary/15 pl-1", depth > 0 && "ml-4")}>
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
      </div>
    </div>
  );
}

export function AddNodePanel({
  onSelectProvider,
  onClose,
  catalogSource = defaultWorkflowCatalog,
  catalogLoading = false,
  catalogError,
  width,
  onWidthChange,
  onResizeEnd,
}: {
  onSelectProvider: (provider: ProviderNodeDefinition) => void;
  onClose: () => void;
  catalogSource?: CatalogBranch[];
  catalogLoading?: boolean;
  catalogError?: string | undefined;
  width: number;
  onWidthChange: (width: number) => void;
  onResizeEnd: () => void;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const catalog = useMemo(
    () =>
      catalogSource
        .map((branch) => filterBranch(branch, normalizedQuery))
        .filter((branch): branch is CatalogBranch => branch !== null),
    [catalogSource, normalizedQuery],
  );

  return (
    <aside
      className="side-panel-glass absolute bottom-4 right-4 top-4 z-20 flex min-h-0 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-white/55 lg:relative lg:inset-auto lg:my-4 lg:mr-4 lg:ml-0 lg:shrink-0"
      style={{ width }}
    >
      <div
        role="separator"
        aria-label="Resize node catalog"
        aria-orientation="vertical"
        aria-valuemin={280}
        aria-valuemax={520}
        aria-valuenow={width}
        tabIndex={0}
        className="absolute bottom-0 left-0 top-0 z-30 hidden w-2.5 cursor-ew-resize touch-none bg-transparent hover:bg-blue-300/50 focus:bg-blue-300/50 lg:block"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          event.preventDefault();
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          onWidthChange(
            Math.max(
              280,
              Math.min(
                520,
                event.currentTarget.parentElement!.getBoundingClientRect().right - event.clientX,
              ),
            ),
          );
        }}
        onPointerUp={onResizeEnd}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          onWidthChange(
            Math.max(280, Math.min(520, width + (event.key === "ArrowLeft" ? 20 : -20))),
          );
          onResizeEnd();
        }}
      >
        <span className="pointer-events-none absolute left-0 top-1/2 h-12 w-1 -translate-y-1/2 rounded-full bg-slate-300" />
      </div>
      <div className="flex items-start border-b border-white/45 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">Add Node</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Select a connected action or explore available integrations
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Add Node panel"
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="border-b border-white/45 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search actions or integrations..."
            className="h-8 rounded-xl border-white/55 bg-white/30 pl-8 text-xs text-foreground shadow-[inset_0_1px_0_white] backdrop-blur-md placeholder:text-muted-foreground"
          />
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {catalogLoading ? (
          <p className="px-4 py-3 text-[11px] text-muted-foreground">
            Loading discovered ValueOps capabilities...
          </p>
        ) : null}
        {catalogError ? (
          <p className="mx-3 my-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-[11px] text-destructive">
            {catalogError}
          </p>
        ) : null}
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
          <p className="px-4 py-8 text-center text-xs text-muted-foreground">
            No actions or integrations match “{query}”.
          </p>
        )}
      </ScrollArea>
    </aside>
  );
}
