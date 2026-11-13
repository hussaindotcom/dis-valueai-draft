import { createFileRoute } from "@tanstack/react-router";
import { Bot, KeyRound, Loader2, Plug, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/orchestra/AppShell";
import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import { Metric, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { IdpConnectionSheet } from "@/components/orchestra/IdpConnectionSheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  knownIdps,
  customIdpOptions,
  resolveLeafLabel,
  type KnownIdp,
  type CustomIdpOption,
} from "@/lib/idp-connections";
import {
  deleteIdpIntegration,
  discoverIdpCapabilities,
  getIdpDiscoveryStatus,
  listSavedIntegrations,
} from "@/lib/idp-api";

type ConnectedEntry = {
  id: string;
  name: string;
  detail?: string;
  providerState?: string;
  providerHealth?: string;
  capabilityCount?: number;
  catalogRevision?: string | null;
  lastError?: string | null;
};

function isAgentEntry(id: string) {
  return id === "agent_based" || id.startsWith("agent_based.");
}

function supportsDiscovery(id: string) {
  return isAgentEntry(id) || id === "valueops" || id === "backstage";
}

function findEntry(
  id: string,
): { kind: "known"; idp: KnownIdp } | { kind: "custom"; option: CustomIdpOption } | null {
  const known = knownIdps.find((i) => i.id === id);
  if (known) return { kind: "known", idp: known };
  const custom = customIdpOptions.find((o) => o.id === id);
  if (custom) return { kind: "custom", option: custom };
  if (isAgentEntry(id)) {
    const agent = customIdpOptions.find((option) => option.id === "agent_based");
    if (agent) return { kind: "custom", option: agent };
  }
  return null;
}

function KnownIdpIcon({ idp }: { idp: KnownIdp }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <img
        src={`https://cdn.simpleicons.org/${idp.id}`}
        alt={idp.name}
        className="size-5 object-contain"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="text-[11px] font-bold text-muted-foreground">
      {idp.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function KnownIdpCard({
  idp,
  connected,
  onConfigure,
}: {
  idp: KnownIdp;
  connected: boolean;
  onConfigure: () => void;
}) {
  return (
    <div className="panel flex flex-col justify-between gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted/60">
          <KnownIdpIcon idp={idp} />
        </div>
        <div>
          <p className="text-sm font-semibold">{idp.name}</p>
          <Pill variant={connected ? "success" : "neutral"} className="mt-1">
            {connected ? "Connected" : "Not connected"}
          </Pill>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{idp.tagline}</p>
      <button
        type="button"
        onClick={onConfigure}
        className="flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
      >
        <Plug className="size-3" />
        {connected ? "Manage" : "Configure"}
      </button>
    </div>
  );
}

function CustomIdpCard({
  option,
  connected,
  onConfigure,
}: {
  option: CustomIdpOption;
  connected: boolean;
  onConfigure: () => void;
}) {
  const Icon = option.id === "agent_based" ? Bot : KeyRound;
  return (
    <div className="panel flex flex-col justify-between gap-3 p-4">
      <div className="flex items-center gap-2.5">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted/60">
          <Icon className="size-4" />
        </div>
        <div>
          <p className="text-sm font-semibold">{option.name}</p>
          <Pill variant={connected ? "success" : "neutral"} className="mt-1">
            {connected ? "Connected" : "Not connected"}
          </Pill>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{option.description}</p>
      <button
        type="button"
        onClick={onConfigure}
        className="flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
      >
        <Plug className="size-3" />
        {option.id === "agent_based" ? "Add agent" : connected ? "Manage" : "Configure"}
      </button>
    </div>
  );
}

function SavedIntegrationRow({
  entry,
  onManage,
  onDisconnect,
  onDiscover,
  canManage,
  canDisconnect,
}: {
  entry: ConnectedEntry;
  onManage: () => void;
  onDisconnect: () => Promise<void>;
  onDiscover?: () => Promise<void>;
  canManage: boolean;
  canDisconnect: boolean;
}) {
  const resolved = findEntry(entry.id);
  const [disconnecting, setDisconnecting] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const providerTone =
    entry.providerHealth === "healthy"
      ? "success"
      : entry.providerHealth === "degraded"
        ? "warning"
        : entry.providerHealth === "error"
          ? "danger"
          : "neutral";

  async function handleConfirmDisconnect() {
    setDisconnecting(true);
    await onDisconnect();
    setDisconnecting(false);
  }

  async function handleDiscover() {
    if (!onDiscover) return;
    setDiscovering(true);
    await onDiscover();
    setDiscovering(false);
  }

  return (
    <div className="panel flex items-center justify-between gap-3 p-4">
      <div className="flex items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted/60">
          {resolved?.kind === "known" ? (
            <KnownIdpIcon idp={resolved.idp} />
          ) : resolved?.kind === "custom" && resolved.option.id === "agent_based" ? (
            <Bot className="size-4" />
          ) : (
            <KeyRound className="size-4" />
          )}
        </div>
        <div>
          <p className="text-sm font-semibold">{entry.name}</p>
          {entry.detail && <p className="text-xs text-muted-foreground">{entry.detail}</p>}
          {supportsDiscovery(entry.id) ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {entry.capabilityCount ?? 0} capabilities · {entry.providerState ?? "not discovered"}
              {entry.catalogRevision ? ` · revision ${entry.catalogRevision}` : ""}
            </p>
          ) : null}
          {entry.lastError ? (
            <p className="mt-1 max-w-xl text-[11px] text-destructive">{entry.lastError}</p>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Pill variant={supportsDiscovery(entry.id) ? providerTone : "success"}>
          {supportsDiscovery(entry.id) ? (entry.providerState ?? "pending") : "Connected"}
        </Pill>
        {onDiscover ? (
          <button
            type="button"
            disabled={discovering}
            onClick={() => void handleDiscover()}
            className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/50 disabled:opacity-50"
          >
            {discovering ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <RefreshCw className="size-3" />
            )}
            Discover
          </button>
        ) : null}
        {canManage ? (
          <button
            type="button"
            onClick={onManage}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/50"
          >
            Manage
          </button>
        ) : null}
        {canDisconnect ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                type="button"
                disabled={disconnecting}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                {disconnecting ? (
                  <span className="flex items-center gap-1">
                    <Loader2 className="size-3 animate-spin" /> Disconnecting...
                  </span>
                ) : (
                  "Disconnect"
                )}
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Disconnect {entry.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes the saved connection and its stored credentials from the backend.
                  You'll need to reconnect and re-enter credentials to use it again.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleConfirmDisconnect}>Disconnect</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    </div>
  );
}

type ActiveSheet =
  { kind: "known"; idp: KnownIdp } | { kind: "custom"; option: CustomIdpOption; entryId?: string };

function entryRoot(resolved: NonNullable<ReturnType<typeof findEntry>>) {
  if (resolved.kind === "known") return resolved.idp.root;
  return {
    kind: "fields" as const,
    id: resolved.option.id,
    label: resolved.option.name,
    fields: resolved.option.fields,
  };
}

function IntegrationHubPage() {
  const { data: user } = useAuthenticatedUser();
  const canAdd = hasPermission(user, "integration:add");
  const canManage = hasPermission(user, "integration:manage");
  const canDisconnect = hasPermission(user, "integration:disconnect");
  const canDiscover = hasPermission(user, "integration:discover");
  const [connectedEntries, setConnectedEntries] = useState<Record<string, ConnectedEntry>>({});
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet | null>(null);
  const [showConnectionOptions, setShowConnectionOptions] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const saved = await listSavedIntegrations();
      if (cancelled) return;
      const entries: Record<string, ConnectedEntry> = {};
      for (const item of saved) {
        const resolved = findEntry(item.entry_id);
        if (!resolved) continue;
        const name =
          item.display_name ||
          (resolved.kind === "known" ? resolved.idp.name : resolved.option.name);
        const detail = resolveLeafLabel(entryRoot(resolved), item.path);
        const discovery = supportsDiscovery(item.entry_id)
          ? await getIdpDiscoveryStatus(item.entry_id)
          : null;
        entries[item.entry_id] = {
          id: item.entry_id,
          name,
          ...(detail ? { detail } : {}),
          ...(discovery
            ? {
                providerState: discovery.state,
                providerHealth: discovery.health,
                capabilityCount: discovery.capability_count,
                catalogRevision: discovery.catalog_revision,
                lastError: discovery.last_error,
              }
            : {}),
        };
      }
      setConnectedEntries(entries);
      setLoadingSaved(false);
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const connectedList = Object.values(connectedEntries);
  const agentCount = connectedList.filter((entry) => isAgentEntry(entry.id)).length;
  const totalEntries = knownIdps.length + customIdpOptions.length + Math.max(0, agentCount - 1);
  const connectedCount = connectedList.length;
  const errorCount = connectedList.filter(
    (entry) =>
      entry.providerHealth === "degraded" ||
      entry.providerHealth === "error" ||
      entry.providerState === "discovery_failed",
  ).length;
  const coverage = totalEntries > 0 ? Math.round((connectedCount / totalEntries) * 100) : 0;

  function markConnected(id: string, name: string, detail?: string) {
    setConnectedEntries((prev) => ({
      ...prev,
      [id]: { id, name, ...(detail ? { detail } : {}) },
    }));
    if (supportsDiscovery(id)) {
      void refreshDiscoveryState(id);
    }
  }

  async function refreshDiscoveryState(id: string) {
    const discovery = await getIdpDiscoveryStatus(id);
    if (!discovery) return;
    setConnectedEntries((previous) => {
      const current = previous[id];
      if (!current) return previous;
      return {
        ...previous,
        [id]: {
          ...current,
          providerState: discovery.state,
          providerHealth: discovery.health,
          capabilityCount: discovery.capability_count,
          catalogRevision: discovery.catalog_revision,
          lastError: discovery.last_error,
        },
      };
    });
  }

  async function handleDiscover(id: string, name: string) {
    const result = await discoverIdpCapabilities(id);
    await refreshDiscoveryState(id);
    if (result.success) {
      toast.success(`${name} capabilities refreshed`, {
        description: result.message,
      });
    } else {
      toast.error(`${name} discovery failed`, { description: result.message });
    }
  }

  function openFromSavedRow(id: string) {
    const resolved = findEntry(id);
    if (resolved)
      setActiveSheet(resolved.kind === "custom" ? { ...resolved, entryId: id } : resolved);
  }

  async function handleDisconnect(id: string, name: string) {
    const ok = await deleteIdpIntegration(id);
    if (ok) {
      setConnectedEntries((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      toast.success(`${name} disconnected`);
    } else {
      toast.error(`Couldn't disconnect ${name}`);
    }
  }

  return (
    <AppShell title="Integration Hub" breadcrumb={["valuemomentum", "integrations"]}>
      <div className="panel mb-6 flex flex-wrap items-start justify-between gap-4 p-6">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Plug className="size-4" />
          </div>
          <div>
            <p className="mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Organization
            </p>
            <h2 className="font-display text-lg font-semibold">Integration Hub</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Connect, configure, and monitor your entire DevOps toolchain.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill variant="neutral">{totalEntries} integrations</Pill>
              <Pill variant="neutral">{connectedCount} connected</Pill>
              <Pill variant={errorCount ? "danger" : "success"}>{errorCount} errors</Pill>
            </div>
          </div>
        </div>
        {canAdd ? (
          <button
            type="button"
            aria-expanded={showConnectionOptions}
            aria-controls="integration-connection-options"
            onClick={() => setShowConnectionOptions((visible) => !visible)}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            {showConnectionOptions ? "Hide options" : "Add integration"}
          </button>
        ) : null}
      </div>

      {showConnectionOptions && (
        <div id="integration-connection-options" className="mb-8">
          <SectionTitle
            title="Supported IDPs"
            description="Pre-built connection paths for well-known internal developer platforms"
          />
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {knownIdps.map((idp) => (
              <KnownIdpCard
                key={idp.id}
                idp={idp}
                connected={Boolean(connectedEntries[idp.id])}
                onConfigure={() => setActiveSheet({ kind: "known", idp })}
              />
            ))}
          </div>

          <SectionTitle
            title="Custom IDP"
            description="Connect a platform of your own, either through an agent or a direct API key"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {customIdpOptions.map((option) => (
              <CustomIdpCard
                key={option.id}
                option={option}
                connected={
                  option.id === "agent_based"
                    ? agentCount > 0
                    : Boolean(connectedEntries[option.id])
                }
                onConfigure={() =>
                  setActiveSheet({
                    kind: "custom",
                    option,
                    ...(option.id === "agent_based"
                      ? { entryId: `agent_based.${crypto.randomUUID()}` }
                      : {}),
                  })
                }
              />
            ))}
          </div>
        </div>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Total integrations" value={String(totalEntries)} />
        <Metric label="Connected" value={String(connectedCount)} hint={`${coverage}% coverage`} />
        <Metric
          label="Errors"
          value={String(errorCount)}
          hint={errorCount ? "Provider discovery needs attention" : "All healthy"}
          trend={errorCount ? "down" : "up"}
        />
        <Metric label="Data freshness" value="< 5m" hint="Syncing: 0" />
      </div>

      <SectionTitle
        title="Saved integrations"
        description={
          loadingSaved
            ? "Loading..."
            : connectedCount > 0
              ? `${connectedCount} of ${totalEntries} available integrations connected`
              : "Nothing connected yet"
        }
      />
      {loadingSaved ? (
        <div className="panel mb-8 flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading saved integrations...
        </div>
      ) : connectedList.length > 0 ? (
        <div className="mb-8 space-y-3">
          {connectedList.map((entry) => (
            <SavedIntegrationRow
              key={entry.id}
              entry={entry}
              onManage={() => openFromSavedRow(entry.id)}
              onDisconnect={() => handleDisconnect(entry.id, entry.name)}
              canManage={canManage}
              canDisconnect={canDisconnect}
              {...(supportsDiscovery(entry.id) && canDiscover
                ? { onDiscover: () => handleDiscover(entry.id, entry.name) }
                : {})}
            />
          ))}
        </div>
      ) : (
        <div className="panel mb-8 p-6 text-sm text-muted-foreground">
          No integrations connected yet.
        </div>
      )}

      {activeSheet?.kind === "known" && (
        <IdpConnectionSheet
          open
          onOpenChange={(open) => {
            if (!open) setActiveSheet(null);
          }}
          entryId={activeSheet.idp.id}
          title={`Configure ${activeSheet.idp.name}`}
          description={activeSheet.idp.tagline}
          root={activeSheet.idp.root}
          onSaved={(detail) => markConnected(activeSheet.idp.id, activeSheet.idp.name, detail)}
        />
      )}

      {activeSheet?.kind === "custom" && (
        <IdpConnectionSheet
          open
          onOpenChange={(open) => {
            if (!open) setActiveSheet(null);
          }}
          entryId={activeSheet.entryId ?? activeSheet.option.id}
          title={`Configure ${activeSheet.option.name}`}
          description={activeSheet.option.description}
          root={{
            kind: "fields",
            id: activeSheet.option.id,
            label: activeSheet.option.name,
            fields: activeSheet.option.fields,
          }}
          onSaved={(detail, values) =>
            markConnected(
              activeSheet.entryId ?? activeSheet.option.id,
              values?.["display_name"] || activeSheet.option.name,
              detail,
            )
          }
        />
      )}
    </AppShell>
  );
}

export const Route = createFileRoute("/integrations")({
  component: IntegrationHubPage,
});
