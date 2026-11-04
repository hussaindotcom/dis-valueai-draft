import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Copy,
  LayoutGrid,
  Search,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";

import { ValidationAssistantPanel } from "./ValidationAssistantPanel";
import { Pill, SectionTitle } from "@/components/orchestra/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  platformApi,
  type CapabilityCandidate,
  type CapabilityCandidateDetail,
  type CapabilityDiscoveryRun,
  type CapabilityOutboxEvent,
  type EffectiveCapability,
} from "@/lib/platform-api";

type CatalogView = "managerial" | "developer";
type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

function latestPublicationEvents(events: CapabilityOutboxEvent[]) {
  const seen = new Set<string>();
  return [...events]
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .filter((event) => {
      const key = event.capabilityRef.id ?? event.eventId;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

type CatalogCapability = {
  id: string;
  title: string;
  description: string;
  domain: string;
  adapter: string;
  riskLevel: string;
  operationType: string;
  status: string;
  statusTone: StatusTone;
  updatedAt: string | undefined;
  inputSummary: string | undefined;
  outputSummary: string | undefined;
  candidate: CapabilityCandidate | undefined;
  effective: EffectiveCapability | undefined;
};

function titleCase(value: string) {
  return value
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function capabilityName(id: string) {
  return titleCase(id.split(".").at(-1) ?? id);
}

function shortDigest(digest?: string) {
  if (!digest) return "Not available";
  const value = digest.replace("sha256:", "");
  return value.length > 18 ? `${value.slice(0, 10)}…${value.slice(-7)}` : value;
}

function formatTimestamp(value?: string | null) {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function candidateStatus(candidate: CapabilityCandidate): {
  label: string;
  tone: StatusTone;
} {
  const state = candidate.state.toUpperCase();
  if (candidate.validationStatus === "FAILED" || state.includes("FAILED") || state === "REJECTED") {
    return { label: "Needs attention", tone: "danger" };
  }
  if (state === "PENDING_APPROVAL") return { label: "Needs review", tone: "warning" };
  if (state === "DISCOVERED") return { label: "Discovered", tone: "info" };
  if (["APPROVED", "PUBLISHED", "SYNCHRONIZED"].includes(state)) {
    return { label: "Approved", tone: "success" };
  }
  return { label: titleCase(candidate.state), tone: "neutral" };
}

function JsonBlock({ value }: { value: unknown }) {
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(value, null, 2);

  async function copy() {
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <div className="relative min-w-0">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={
          "absolute right-2 top-2 z-10 h-7 border-white/15 bg-white/10 px-2 " +
          "text-[10px] text-slate-200 hover:bg-white/15 hover:text-white"
        }
        onClick={() => void copy()}
      >
        {copied ? <Check className="mr-1 size-3" /> : <Copy className="mr-1 size-3" />}
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre
        className={
          "mono max-h-80 overflow-auto rounded-xl bg-slate-950 p-4 pr-20 " +
          "text-[10px] leading-5 text-slate-100"
        }
      >
        {text}
      </pre>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string | number;
  detail: string;
  tone: "primary" | "success" | "warning" | "info";
}) {
  const accents = {
    primary: "border-l-primary",
    success: "border-l-success",
    warning: "border-l-warning",
    info: "border-l-info",
  };
  return (
    <div className={`panel border-l-[3px] p-4 ${accents[tone]}`}>
      <p className="font-display text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-sm font-medium">{label}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-border/80 bg-muted/20 p-3">
      <p className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="mt-1.5 text-sm">{value}</div>
    </div>
  );
}

export function CapabilityLifecyclePanel() {
  const [candidates, setCandidates] = useState<CapabilityCandidate[]>([]);
  const [runs, setRuns] = useState<CapabilityDiscoveryRun[]>([]);
  const [runDetail, setRunDetail] = useState<CapabilityDiscoveryRun | null>(null);
  const [inventory, setInventory] = useState<{
    runId: string;
    data: Record<string, unknown>;
  } | null>(null);
  const [effective, setEffective] = useState<EffectiveCapability[]>([]);
  const [selected, setSelected] = useState<CapabilityCandidateDetail | null>(null);
  const [selectedCapabilityId, setSelectedCapabilityId] = useState<string>();
  const [outbox, setOutbox] = useState<CapabilityOutboxEvent[]>([]);
  const [comment, setComment] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [view, setView] = useState<CatalogView>("managerial");
  const [query, setQuery] = useState("");
  const [domain, setDomain] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const currentOutbox = useMemo(() => latestPublicationEvents(outbox), [outbox]);
  const historicalOutboxCount = outbox.length - currentOutbox.length;

  const load = useCallback(async (selectedId?: string) => {
    const [
      candidateResult,
      developmentResult,
      uatResult,
      productionResult,
      outboxResult,
      runResult,
    ] = await Promise.allSettled([
      platformApi.listCapabilityCandidates(),
      platformApi.listEffectiveCapabilities("development"),
      platformApi.listEffectiveCapabilities("uat"),
      platformApi.listEffectiveCapabilities("production"),
      platformApi.getCapabilityOutbox(),
      platformApi.listCapabilityDiscoveryRuns(),
    ]);
    const failures: string[] = [];
    const message = (label: string, reason: unknown) =>
      `${label}: ${reason instanceof Error ? reason.message : "request failed"}`;

    if (candidateResult.status === "fulfilled") setCandidates(candidateResult.value.items);
    else failures.push(message("Candidates", candidateResult.reason));

    const effectiveItems: EffectiveCapability[] = [];
    for (const [label, result] of [
      ["Development capabilities", developmentResult],
      ["UAT capabilities", uatResult],
      ["Production capabilities", productionResult],
    ] as const) {
      if (result.status === "fulfilled") effectiveItems.push(...result.value.items);
      else failures.push(message(label, result.reason));
    }
    setEffective([
      ...new Map(
        effectiveItems.map((item) => [`${item.capabilityId}:${item.digest}`, item]),
      ).values(),
    ]);

    if (outboxResult.status === "fulfilled") setOutbox(outboxResult.value.events);
    else failures.push(message("Publication status", outboxResult.reason));
    if (runResult.status === "fulfilled") setRuns(runResult.value.items);
    else failures.push(message("Discovery runs", runResult.reason));

    if (selectedId) {
      try {
        const detail = await platformApi.getCapabilityCandidate(selectedId);
        setSelected(detail);
        setSelectedCapabilityId(detail.capabilityId);
        try {
          setRunDetail(await platformApi.getCapabilityDiscoveryRun(detail.discoveryRunId));
        } catch (reason) {
          failures.push(message("Discovery evidence", reason));
        }
      } catch (reason) {
        failures.push(message("Selected capability", reason));
      }
    }
    setError(
      failures.length ? `Some catalog data could not be loaded. ${failures.join(" ")}` : undefined,
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function selectCandidate(candidateId: string) {
    try {
      const detail = await platformApi.getCapabilityCandidate(candidateId);
      setSelected(detail);
      setSelectedCapabilityId(detail.capabilityId);
      try {
        setRunDetail(await platformApi.getCapabilityDiscoveryRun(detail.discoveryRunId));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load discovery evidence.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load capability details.");
    }
  }

  async function act(action: () => Promise<unknown>, message: string, validation = false) {
    setBusy(true);
    try {
      await action();
      // The mutation itself is complete at this point. Refresh the selected
      // database record first so validation/approval feels immediate; the
      // slower effective catalogs, discovery history and publication status
      // can reconcile in the background.
      const selectedId = selected?.candidateId;
      let updated: CapabilityCandidateDetail | null = null;
      if (selectedId) {
        const detail = await platformApi.getCapabilityCandidate(selectedId);
        updated = detail;
        setSelected(detail);
        setSelectedCapabilityId(detail.capabilityId);
        setCandidates((current) =>
          current.map((candidate) =>
            candidate.candidateId === detail.candidateId ? detail : candidate,
          ),
        );
      }
      if (validation && updated?.validationStatus === "FAILED") {
        const firstError = updated.validationResults.find((result) => !result.passed)?.error;
        toast.error("Validation failed", {
          description: firstError?.message ?? "Review the failed checks below.",
        });
      } else {
        toast.success(message);
      }
      void load(selectedId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Capability action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function processOutbox() {
    setBusy(true);
    try {
      const result = await platformApi.processCapabilityOutbox();
      await load(selected?.candidateId);
      const failures = latestPublicationEvents(result.events).filter(
        (event) => event.status === "failed",
      );
      if (failures.length) {
        const reason = failures[0]?.lastError ?? "The catalog worker did not provide an error.";
        setError(`Catalog publication failed: ${reason}`);
        toast.error("Capability publication failed");
      } else {
        setError(undefined);
        toast.success(`${result.published ?? 0} capability revisions published`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to process publication outbox.");
    } finally {
      setBusy(false);
    }
  }

  const insights = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<CapabilityDiscoveryRun["counts"]["interpretation"]>["insights"][number]
    >();
    for (const run of [...runs, ...(runDetail ? [runDetail] : [])]) {
      for (const insight of run.counts.interpretation?.insights ?? []) {
        map.set(insight.sourceKey, insight);
      }
    }
    return map;
  }, [runDetail, runs]);

  const catalogItems = useMemo(() => {
    const byId = new Map<string, CatalogCapability>();

    for (const capability of effective) {
      const existing = byId.get(capability.capabilityId);
      const environments = new Set([
        ...(existing?.effective?.supportedEnvironments ?? []),
        ...(capability.supportedEnvironments ?? []),
      ]);
      byId.set(capability.capabilityId, {
        id: capability.capabilityId,
        title: capability.title || capabilityName(capability.capabilityId),
        description: capability.description || "Approved for use in Orchestra workflows.",
        domain: capability.domain || "Platform",
        adapter: capability.adapter,
        riskLevel: capability.riskLevel,
        operationType: capability.operationType,
        status:
          capability.availability === "available"
            ? "Available"
            : titleCase(capability.availability),
        statusTone: capability.availability === "available" ? "success" : "warning",
        effective: { ...capability, supportedEnvironments: [...environments] },
        candidate: existing?.candidate,
        updatedAt: existing?.updatedAt,
        inputSummary: existing?.inputSummary,
        outputSummary: existing?.outputSummary,
      });
    }

    const orderedCandidates = [...candidates].sort(
      (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    );
    for (const candidate of orderedCandidates) {
      const current = byId.get(candidate.capabilityId);
      if (current?.candidate) continue;
      const insight = insights.get(`${candidate.capabilityId}@${candidate.version}`);
      const state = candidateStatus(candidate);
      const hasPendingRevision = Boolean(
        current?.effective && current.effective.digest !== candidate.digest,
      );
      byId.set(candidate.capabilityId, {
        id: candidate.capabilityId,
        title: current?.title || insight?.nodeLabel || capabilityName(candidate.capabilityId),
        description:
          current?.description ||
          insight?.purpose ||
          `Discovered through ${candidate.adapter} and awaiting catalog review.`,
        domain: current?.domain || candidate.domain || "Platform",
        adapter: current?.adapter || candidate.adapter,
        riskLevel: candidate.riskLevel || current?.riskLevel || "unknown",
        operationType: candidate.operationType || current?.operationType || "pending",
        status: hasPendingRevision ? "Update pending" : current?.status || state.label,
        statusTone: hasPendingRevision ? "warning" : current?.statusTone || state.tone,
        effective: current?.effective,
        candidate,
        updatedAt: candidate.updatedAt,
        inputSummary: insight?.inputsSummary,
        outputSummary: insight?.outputsSummary,
      });
    }

    return [...byId.values()].sort((left, right) => left.title.localeCompare(right.title));
  }, [candidates, effective, insights]);

  const domains = useMemo(
    () => [...new Set(catalogItems.map((item) => item.domain))].sort(),
    [catalogItems],
  );
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return catalogItems.filter(
      (item) =>
        (domain === "all" || item.domain === domain) &&
        (!normalized ||
          item.title.toLowerCase().includes(normalized) ||
          item.id.toLowerCase().includes(normalized) ||
          item.description.toLowerCase().includes(normalized) ||
          item.adapter.toLowerCase().includes(normalized)),
    );
  }, [catalogItems, domain, query]);

  const selectedItem =
    catalogItems.find((item) => item.id === selectedCapabilityId) ?? catalogItems[0];
  const selectedCandidate =
    selected?.candidateId === selectedItem?.candidate?.candidateId ? selected : null;
  const selectedInsight = selectedItem?.candidate
    ? insights.get(`${selectedItem.id}@${selectedItem.candidate.version}`)
    : undefined;
  const selectedContract = selectedCandidate?.contract;
  const selectedHints = (selectedContract?.["uiHints"] ??
    (!selectedItem?.candidate ? selectedItem?.effective?.uiHints : {}) ??
    {}) as Record<string, unknown>;
  const validationMetadata = selectedHints["validation"];
  const testDataRequirements = selectedHints["testDataRequirements"];
  const validationEvidence = selectedHints["validationEvidence"];
  const mockValidated =
    selectedCandidate?.validationMode === "MOCK_VALIDATED" ||
    (validationEvidence !== null &&
      typeof validationEvidence === "object" &&
      !Array.isArray(validationEvidence) &&
      Object.entries(validationEvidence).some(
        ([key, value]) => key === "status" && value === "MOCK_VALIDATED",
      ));
  const latestRun = runs[0];
  const availableCount = catalogItems.filter((item) => item.statusTone === "success").length;
  const reviewCount = catalogItems.filter((item) =>
    ["warning", "danger"].includes(item.statusTone),
  ).length;

  function openDeveloper(item?: CatalogCapability) {
    const target = item ?? selectedItem ?? catalogItems[0];
    setView("developer");
    if (!target) return;
    setSelectedCapabilityId(target.id);
    if (target.candidate) void selectCandidate(target.candidate.candidateId);
    else setSelected(null);
  }

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Capability catalog"
        description={
          view === "managerial"
            ? "A clear view of what workflows can use and what still needs attention."
            : "Inspect executable contracts, provenance, validation, discovery evidence, and publication state."
        }
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setAssistantOpen((open) => !open)} aria-expanded={assistantOpen}>
              Validate with AI
            </Button>
            <div className="flex rounded-xl border border-border bg-muted/50 p-1">
              <button
                type="button"
                aria-pressed={view === "managerial"}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === "managerial"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => setView("managerial")}
              >
                <LayoutGrid className="size-3.5" />
                Managerial
              </button>
              <button
                type="button"
                aria-pressed={view === "developer"}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === "developer"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => openDeveloper()}
              >
                <Terminal className="size-3.5" />
                Developer
              </button>
            </div>
          </div>
        }
      />

      <ValidationAssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onComplete={() => void load(selected?.candidateId)}
      />

      {error ? (
        <div className="panel flex items-start gap-2 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {view === "managerial" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Catalog capabilities"
              value={catalogItems.length}
              detail="Unique workflow actions"
              tone="primary"
            />
            <SummaryCard
              label="Available on canvas"
              value={availableCount}
              detail="Published and ready to use"
              tone="success"
            />
            <SummaryCard
              label="Needs attention"
              value={reviewCount}
              detail="Review, validation, or availability"
              tone="warning"
            />
            <SummaryCard
              label="Latest discovery"
              value={latestRun ? titleCase(latestRun.status) : "No runs"}
              detail={
                latestRun
                  ? `${latestRun.counts.total ?? 0} found · ${formatTimestamp(latestRun.finishedAt)}`
                  : "No source evidence received"
              }
              tone="info"
            />
          </div>

          <div className="panel p-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by capability, integration, or purpose"
                  className="pl-9"
                />
              </div>
              <Select value={domain} onValueChange={setDomain}>
                <SelectTrigger className="w-full sm:w-52">
                  <SelectValue placeholder="All domains" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All domains</SelectItem>
                  {domains.map((item) => (
                    <SelectItem key={item} value={item}>
                      {titleCase(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {filteredItems.map((item) => (
              <article key={item.id} className="panel flex min-h-52 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold leading-5">{item.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {titleCase(item.domain)} · {item.adapter}
                    </p>
                  </div>
                  <Pill variant={item.statusTone}>{item.status}</Pill>
                </div>
                <p className="mt-3 line-clamp-3 text-sm leading-5 text-muted-foreground">
                  {item.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Pill>
                    {item.operationType === "pending" ? "Operation pending" : item.operationType}
                  </Pill>
                  <Pill
                    variant={
                      item.riskLevel === "high" || item.riskLevel === "critical"
                        ? "warning"
                        : "neutral"
                    }
                  >
                    {item.riskLevel} risk
                  </Pill>
                  {item.effective?.supportedEnvironments?.map((environment) => (
                    <Pill key={environment} variant="info">
                      {environment}
                    </Pill>
                  ))}
                </div>
                <div className="mt-auto flex items-end justify-between gap-3 border-t border-border/70 pt-3">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock3 className="size-3" />
                    {item.updatedAt
                      ? `Updated ${formatTimestamp(item.updatedAt)}`
                      : "Published revision"}
                  </span>
                  <button
                    type="button"
                    className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                    onClick={() => openDeveloper(item)}
                  >
                    Technical detail <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {!filteredItems.length ? (
            <div className="panel p-8 text-center text-sm text-muted-foreground">
              No capabilities match this search and domain.
            </div>
          ) : null}
        </>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="panel overflow-hidden">
              <div className="border-b border-border p-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Find a capability"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Select value={domain} onValueChange={setDomain}>
                  <SelectTrigger className="mt-2 h-8 text-xs">
                    <SelectValue placeholder="All domains" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All domains</SelectItem>
                    {domains.map((item) => (
                      <SelectItem key={item} value={item}>
                        {titleCase(item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="max-h-[680px] overflow-y-auto p-2">
                {filteredItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mb-1 w-full rounded-xl border p-3 text-left transition-colors ${
                      item.id === selectedItem?.id
                        ? "border-primary/30 bg-primary/10"
                        : "border-transparent hover:border-border hover:bg-muted/40"
                    }`}
                    onClick={() => {
                      setSelectedCapabilityId(item.id);
                      if (item.candidate) void selectCandidate(item.candidate.candidateId);
                      else setSelected(null);
                    }}
                  >
                    <p className="mono break-all text-[10px] leading-4 text-primary">{item.id}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">{item.title}</span>
                      <Pill variant={item.statusTone}>{item.status}</Pill>
                    </div>
                  </button>
                ))}
              </div>
            </aside>

            {selectedItem ? (
              <section className="panel min-w-0 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold">{selectedItem.title}</h3>
                    <p className="mono mt-1 break-all text-[11px] text-muted-foreground">
                      {selectedItem.id}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Pill>
                        {selectedItem.candidate?.version ?? selectedItem.effective?.version}
                      </Pill>
                      <Pill>{selectedItem.domain}</Pill>
                      <Pill>{selectedItem.adapter}</Pill>
                      {mockValidated && <Pill variant="warning">MOCK_VALIDATED</Pill>}
                      {selectedCandidate?.validationMode === "SCHEMA_ONLY" && (
                        <Pill variant="neutral">SCHEMA_ONLY</Pill>
                      )}
                    </div>
                  </div>
                  <Pill variant={selectedItem.statusTone}>{selectedItem.status}</Pill>
                </div>

                <Tabs defaultValue="overview" className="mt-5">
                  <TabsList className="h-auto max-w-full justify-start overflow-x-auto bg-muted/50">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="contract">Executable contract</TabsTrigger>
                    <TabsTrigger value="validation">Schemas &amp; tests</TabsTrigger>
                    <TabsTrigger value="provenance">Provenance</TabsTrigger>
                    <TabsTrigger value="history">History</TabsTrigger>
                  </TabsList>

                  <TabsContent value="overview" className="mt-4 space-y-4">
                    <p className="text-sm leading-6 text-muted-foreground">
                      {selectedInsight?.purpose ?? selectedItem.description}
                    </p>
                    <div className="grid gap-3 md:grid-cols-2">
                      <DetailField
                        label="Accepts"
                        value={
                          selectedInsight?.inputsSummary ??
                          selectedItem.inputSummary ??
                          "See input schema"
                        }
                      />
                      <DetailField
                        label="Returns"
                        value={
                          selectedInsight?.outputsSummary ??
                          selectedItem.outputSummary ??
                          "See output schema"
                        }
                      />
                      <DetailField
                        label="Operation"
                        value={titleCase(selectedItem.operationType)}
                      />
                      <DetailField label="Risk" value={titleCase(selectedItem.riskLevel)} />
                      <DetailField
                        label="Digest"
                        value={
                          <span className="mono text-xs">
                            {shortDigest(
                              selectedItem.candidate?.digest ?? selectedItem.effective?.digest,
                            )}
                          </span>
                        }
                      />
                      <DetailField
                        label="Environments"
                        value={
                          selectedItem.effective?.supportedEnvironments?.join(", ") ||
                          "Awaiting publication"
                        }
                      />
                    </div>
                    {selectedInsight?.dependencies.length ? (
                      <div className="rounded-xl border border-border/80 p-4">
                        <p className="text-xs font-semibold">Dependencies</p>
                        <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                          {selectedInsight.dependencies.map((dependency) => (
                            <li key={dependency}>• {dependency}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </TabsContent>

                  <TabsContent value="contract" className="mt-4 space-y-3">
                    <JsonBlock
                      value={
                        selectedCandidate?.contract ?? {
                          id: selectedItem.effective?.capabilityId,
                          version: selectedItem.effective?.version,
                          inputSchema: selectedItem.effective?.inputSchema,
                          outputSchema: selectedItem.effective?.outputSchema,
                          approvalRequired: selectedItem.effective?.approvalRequired,
                        }
                      }
                    />
                  </TabsContent>

                  <TabsContent value="validation" className="mt-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {!selectedCandidate && selectedItem?.candidate
                        ? "Loading the selected capability contract..."
                        : validationMetadata
                          ? "Published validation metadata for this exact revision. Required resources and permissions still apply."
                          : "No authored validation metadata was published for this revision. The checklist below shows what its owner must add before execution validation."}
                    </p>
                    <DetailField
                      label="Declared operation"
                      value={String(
                        selectedContract?.["operationType"] ??
                          selectedItem?.operationType ??
                          "Unknown",
                      )}
                    />
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">Input schema</p>
                      <JsonBlock
                        value={
                          selectedContract?.["inputSchema"] ??
                          selectedItem?.effective?.inputSchema ??
                          null
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">Output schema</p>
                      <p className="text-xs text-muted-foreground">
                        Source schema status:{" "}
                        {String(selectedHints["outputSchemaStatus"] ?? "not reported")}. A generic
                        response wrapper does not prove business behavior.
                      </p>
                      <JsonBlock
                        value={
                          selectedContract?.["outputSchema"] ??
                          selectedItem?.effective?.outputSchema ??
                          null
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">Tests, resource lookups and cleanup</p>
                      <JsonBlock
                        value={{
                          agentValidation: validationMetadata ?? null,
                          testDataRequirements: testDataRequirements ?? null,
                        }}
                      />
                    </div>
                  </TabsContent>

                  <TabsContent value="provenance" className="mt-4 space-y-3">
                    <JsonBlock
                      value={
                        selectedCandidate
                          ? {
                              provenance: selectedCandidate.provenance,
                              agentExecutionMetadata: {
                                operationType: selectedContract?.["operationType"],
                                execution: selectedContract?.["execution"],
                                security: selectedContract?.["security"],
                                context: selectedHints,
                              },
                              validation: selectedCandidate.validationResults,
                              interpretation: selectedInsight,
                            }
                          : {
                              digest: selectedItem.effective?.digest,
                              availability: selectedItem.effective?.availability,
                              lifecycle: selectedItem.effective?.lifecycle,
                              agentExecutionMetadata: {
                                operationType: selectedItem.effective?.operationType,
                                execution: selectedItem.effective?.execution,
                                security: selectedItem.effective?.security,
                                context: selectedItem.effective?.uiHints,
                              },
                            }
                      }
                    />
                  </TabsContent>

                  <TabsContent value="history" className="mt-4 space-y-3">
                    <JsonBlock
                      value={{
                        previousRevision: selectedCandidate?.previousRevision ?? null,
                        approvals: selectedCandidate?.approvalHistory ?? [],
                        publicationEvents: outbox.filter(
                          (event) => event.capabilityRef.id === selectedItem.id,
                        ),
                      }}
                    />
                  </TabsContent>
                </Tabs>

                {selectedCandidate ? (
                  <div className="mt-5 space-y-3 border-t border-border pt-4">
                    {mockValidated && (
                      <p className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-xs">
                        MOCK_VALIDATED means schemas and simulated operation flows passed. No live
                        provider behavior, credentials, permissions, or availability were tested.
                      </p>
                    )}
                    <div>
                      <p className="text-sm font-semibold">Review this revision</p>
                      <p className="text-xs text-muted-foreground">
                        Decisions apply to this exact digest:{" "}
                        {shortDigest(selectedCandidate.digest)}
                      </p>
                    </div>
                    {selectedCandidate.validationStatus === "FAILED" && (
                      <div
                        role="alert"
                        className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm"
                      >
                        <p className="font-semibold text-destructive">
                          Validation failed. Fix these checks before approval:
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                          {selectedCandidate.validationResults
                            .filter((result) => !result.passed)
                            .map((result, index) => (
                              <li key={`${result.gate}-${result.error?.code ?? index}`}>
                                {result.error?.message ?? `${result.gate} failed`}
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                    <Textarea
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      placeholder="Approval or rejection comment"
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        disabled={
                          busy ||
                          !["DISCOVERED", "VALIDATION_FAILED", "REJECTED"].includes(
                            selectedCandidate.state,
                          )
                        }
                        onClick={() =>
                          void act(
                            () =>
                              platformApi.validateCapabilityCandidate(
                                selectedCandidate.candidateId,
                              ),
                            "Validation passed",
                            true,
                          )
                        }
                      >
                        Schema checks only
                      </Button>
                      <Button
                        disabled={busy || selectedCandidate.state !== "PENDING_APPROVAL"}
                        onClick={() =>
                          void act(
                            () =>
                              platformApi.decideCapabilityCandidate(
                                selectedCandidate.candidateId,
                                "approve",
                                selectedCandidate.digest,
                                comment,
                              ),
                            "Exact digest approved",
                          )
                        }
                      >
                        <ShieldCheck className="mr-1.5 size-4" />
                        Approve digest
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={busy || selectedCandidate.state !== "PENDING_APPROVAL"}
                        onClick={() =>
                          void act(
                            () =>
                              platformApi.decideCapabilityCandidate(
                                selectedCandidate.candidateId,
                                "reject",
                                selectedCandidate.digest,
                                comment,
                              ),
                            "Candidate rejected",
                          )
                        }
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ) : null}
              </section>
            ) : (
              <div className="panel grid min-h-80 place-items-center p-8 text-sm text-muted-foreground">
                No capability data is available.
              </div>
            )}
          </div>

          <details className="panel group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-info/10 text-info">
                  <Activity className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Discovery operations</p>
                  <p className="text-xs text-muted-foreground">
                    {runs.length} runs · source evidence and agent inventory
                  </p>
                </div>
              </div>
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {runs.map((run) => (
                <div key={run.runId} className="rounded-xl border border-border p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono text-primary">{run.adapterId}</span>
                    <Pill variant={run.status === "succeeded" ? "success" : "danger"}>
                      {run.status}
                    </Pill>
                    <span>{run.counts.total ?? 0} discovered</span>
                    <span>{run.counts.unresolvedCount ?? 0} unresolved</span>
                    <span className="text-muted-foreground">{formatTimestamp(run.finishedAt)}</span>
                  </div>
                  {run.errorSummary ? (
                    <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-destructive">
                      {run.errorSummary}
                    </p>
                  ) : null}
                  {run.sourceType === "agent-discovery-live" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (runDetail?.runId === run.runId) {
                            setRunDetail(null);
                            return;
                          }
                          void platformApi
                            .getCapabilityDiscoveryRun(run.runId)
                            .then(setRunDetail)
                            .catch((reason: unknown) =>
                              setError(
                                reason instanceof Error
                                  ? reason.message
                                  : "Unable to load discovery evidence.",
                              ),
                            );
                        }}
                      >
                        {runDetail?.runId === run.runId ? "Hide evidence" : "View evidence"}
                      </Button>
                      {run.status === "succeeded" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (inventory?.runId === run.runId) {
                              setInventory(null);
                              return;
                            }
                            void platformApi
                              .getCapabilityAgentInventory(run.runId)
                              .then((data) => setInventory({ runId: run.runId, data }))
                              .catch((reason: unknown) =>
                                setError(
                                  reason instanceof Error
                                    ? reason.message
                                    : "Unable to load agent inventory.",
                                ),
                              );
                          }}
                        >
                          {inventory?.runId === run.runId ? "Hide inventory" : "Agent inventory"}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                  {runDetail?.runId === run.runId ? (
                    <div className="mt-3">
                      <JsonBlock
                        value={{
                          interpretation: runDetail.counts.interpretation,
                          evidence: runDetail.counts.evidence,
                          unresolved: runDetail.counts.unresolved,
                          manifestDigest: runDetail.manifestDigest,
                        }}
                      />
                    </div>
                  ) : null}
                  {inventory?.runId === run.runId ? (
                    <div className="mt-3">
                      <JsonBlock value={inventory.data} />
                    </div>
                  ) : null}
                </div>
              ))}
              {!runs.length ? (
                <p className="text-sm text-muted-foreground">No discovery runs recorded.</p>
              ) : null}
            </div>
          </details>

          <details className="panel group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-warning/10 text-warning">
                  <Workflow className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Publication queue</p>
                  <p className="text-xs text-muted-foreground">
                    {currentOutbox.length} current statuses
                    {historicalOutboxCount
                      ? ` · ${historicalOutboxCount} superseded events hidden`
                      : ""}
                  </p>
                </div>
              </div>
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap justify-end gap-2">
                {import.meta.env.DEV ? (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void act(platformApi.importValueOpsFixture, "ValueOps fixture imported")
                    }
                  >
                    Import fixture
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void processOutbox()}
                >
                  Process outbox
                </Button>
              </div>
              {currentOutbox.map((event) => (
                <div key={event.eventId} className="rounded-xl border border-border p-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono break-all text-primary">
                      {event.capabilityRef.id ?? event.eventId}
                    </span>
                    <Pill variant={event.status === "delivered" ? "success" : "warning"}>
                      {event.status}
                    </Pill>
                    <span className="text-muted-foreground">Attempts: {event.attemptCount}</span>
                  </div>
                  {event.lastError ? (
                    <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                      <p className="mono min-w-0 flex-1 break-words text-[10px] text-destructive">
                        {event.lastError}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void act(
                            () => platformApi.retryCapabilityOutbox(event.eventId),
                            "Publication retry completed",
                          )
                        }
                      >
                        Retry
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
              {!currentOutbox.length ? (
                <p className="text-sm text-muted-foreground">The publication queue is clear.</p>
              ) : null}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
