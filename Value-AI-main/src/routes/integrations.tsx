import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Plug, Search } from "lucide-react";

import { AppShell } from "@/components/orchestra/AppShell";
import { Metric, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { ProviderConfigSheet } from "@/components/orchestra/ProviderConfigSheet";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";

type Provider = {
  id: string;
  name: string;
};

type Domain = {
  key: string;
  label: string;
  providers: Provider[];
};

// Source of truth: domain agents and the providers each can activate via credentials.
const domains: Domain[] = [
  {
    key: "scm",
    label: "Source Control",
    providers: [
      { id: "bitbucket", name: "Bitbucket" },
      { id: "github", name: "GitHub" },
      { id: "gitlab", name: "GitLab" },
      { id: "azure_repos", name: "Azure Repos" },
      { id: "aws_codecommit", name: "AWS CodeCommit" },
    ],
  },
  {
    key: "ci",
    label: "CI / Build",
    providers: [
      { id: "jenkins", name: "Jenkins" },
      { id: "tekton", name: "Tekton" },
      { id: "harness", name: "Harness" },
      { id: "bamboo", name: "Bamboo" },
      { id: "aws_codebuild", name: "AWS CodeBuild" },
      { id: "github_actions", name: "GitHub Actions" },
    ],
  },
  {
    key: "cd",
    label: "CD / Deployment",
    providers: [
      { id: "argocd", name: "ArgoCD" },
      { id: "flux", name: "Flux" },
    ],
  },
  {
    key: "sast",
    label: "SAST",
    providers: [
      { id: "sonarqube", name: "SonarQube" },
      { id: "checkmarx", name: "Checkmarx" },
      { id: "aws_security", name: "AWS Security Hub" },
    ],
  },
  {
    key: "runtime_security",
    label: "Runtime Security",
    providers: [
      { id: "blackduck", name: "BlackDuck" },
      { id: "falco", name: "Falco" },
    ],
  },
  {
    key: "image_scan",
    label: "Image Scan",
    providers: [
      { id: "prisma_cloud", name: "Prisma Cloud" },
      { id: "aws_ecr", name: "AWS ECR" },
      { id: "trivy", name: "Trivy" },
    ],
  },
  {
    key: "kubernetes",
    label: "Kubernetes",
    providers: [
      { id: "openshift", name: "OpenShift" },
      { id: "eks", name: "Amazon EKS" },
      { id: "aks", name: "Azure AKS" },
      { id: "gke", name: "Google GKE" },
      { id: "rancher", name: "Rancher" },
    ],
  },
  {
    key: "artifactory",
    label: "Artifactory",
    providers: [
      { id: "jfrog", name: "JFrog" },
      { id: "nexus", name: "Nexus" },
      { id: "azure_artifacts", name: "Azure Artifacts" },
      { id: "aws_codeartifact", name: "AWS CodeArtifact" },
    ],
  },
  {
    key: "project_management",
    label: "Project Management",
    providers: [
      { id: "jira", name: "Jira" },
      { id: "azure_boards", name: "Azure Boards" },
    ],
  },
  {
    key: "itsm",
    label: "ITSM",
    providers: [
      { id: "servicenow", name: "ServiceNow" },
      { id: "jira_service_management", name: "Jira Service Management" },
    ],
  },
  {
    key: "dev_productivity",
    label: "Developer Productivity",
    providers: [
      { id: "copilot", name: "GitHub Copilot" },
      { id: "cursor", name: "Cursor" },
      { id: "codex", name: "Codex" },
    ],
  },
  {
    key: "monitoring",
    label: "Monitoring",
    providers: [
      { id: "grafana", name: "Grafana" },
      { id: "prometheus", name: "Prometheus" },
      { id: "datadog", name: "Datadog" },
      { id: "elk", name: "ELK" },
    ],
  },
];

const totalProviders = domains.reduce((sum, d) => sum + d.providers.length, 0);

// Simple Icons CDN slugs, keyed by provider id. This is independent of any npm
// package version — if a slug doesn't resolve to a real icon, the <img> just
// 404s and ProviderIcon falls back to an initials badge. It can never break
// the build, unlike importing icon components directly.
const providerSlugs: Record<string, string> = {
  bitbucket: "bitbucket",
  github: "github",
  gitlab: "gitlab",
  azure_repos: "azuredevops",
  aws_codecommit: "amazonaws",

  jenkins: "jenkins",
  tekton: "tekton",
  harness: "harness",
  bamboo: "bamboo",
  aws_codebuild: "amazonaws",
  github_actions: "githubactions",

  argocd: "argo",
  flux: "flux",

  sonarqube: "sonarqube",
  checkmarx: "checkmarx",
  aws_security: "amazonaws",

  blackduck: "blackduck",
  falco: "falco",

  aws_ecr: "amazonaws",
  trivy: "trivy",

  openshift: "redhatopenshift",
  eks: "amazoneks",
  aks: "microsoftazure",
  gke: "googlecloud",
  rancher: "rancher",

  jfrog: "jfrog",
  nexus: "sonatype",
  azure_artifacts: "azuredevops",
  aws_codeartifact: "amazonaws",

  jira: "jira",
  azure_boards: "azuredevops",

  servicenow: "servicenow",
  jira_service_management: "jiraservicemanagement",

  copilot: "githubcopilot",
  cursor: "cursor",
  codex: "openai",

  grafana: "grafana",
  prometheus: "prometheus",
  datadog: "datadog",
  elk: "elastic",
};

// Simple Icons has dropped several trademarked corporate marks (Amazon, Microsoft's
// generic marks) entirely, so no slug will ever resolve for them there. Devicon is a
// separate, more permissive icon set that does carry generic AWS/Azure/GCP logos, so
// it's used as a second attempt before giving up to an initials badge.
const DEVICON_AWS = "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/amazonwebservices/amazonwebservices-original.svg";
const DEVICON_AZURE = "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/azure/azure-original.svg";

const providerFallbackUrls: Record<string, string> = {
  aws_codecommit: DEVICON_AWS,
  aws_codebuild: DEVICON_AWS,
  aws_security: DEVICON_AWS,
  aws_ecr: DEVICON_AWS,
  eks: DEVICON_AWS,
  aws_codeartifact: DEVICON_AWS,
  azure_repos: DEVICON_AZURE,
  aks: DEVICON_AZURE,
  azure_artifacts: DEVICON_AZURE,
  azure_boards: DEVICON_AZURE,
};

// These brands have shown up as unavailable across both public icon CDNs tried so
// far. Rather than keep guessing a third source, this checks for a locally-supplied
// SVG FIRST, before any network attempt. Drop a file at public/logos/{brand}.svg
// (e.g. public/logos/aws.svg) and it will be picked up automatically — no code
// change needed. Several provider ids intentionally share one brand file (all the
// AWS services need just one aws.svg, not five separate files).
const localLogoBrand: Record<string, string> = {
  aws_codecommit: "aws",
  aws_codebuild: "aws",
  aws_security: "aws",
  aws_codeartifact: "aws",
  eks: "aws",
  harness: "harness",
  sonarqube: "sonarqube",
  blackduck: "blackduck",
  prisma_cloud: "prismacloud",
  servicenow: "servicenow",
  jira_service_management: "jiraservicemanagement",
  codex: "codex",
};

function buildIconUrls(providerId: string): string[] {
  const urls: string[] = [];
  const brand = localLogoBrand[providerId];
  if (brand) urls.push(`/logos/${brand}.svg`);
  const slug = providerSlugs[providerId];
  if (slug) urls.push(`https://cdn.simpleicons.org/${slug}`);
  const fallback = providerFallbackUrls[providerId];
  if (fallback) urls.push(fallback);
  return urls;
}

function ProviderIcon({ provider }: { provider: Provider }) {
  const urls = buildIconUrls(provider.id);
  const [attempt, setAttempt] = useState(0);

  if (attempt < urls.length) {
    return (
      <img
        key={urls[attempt]}
        src={urls[attempt]}
        alt={provider.name}
        className="size-4 object-contain"
        onError={() => setAttempt((a) => a + 1)}
        onLoad={(e) => {
          // Some CDNs return HTTP 200 with an empty/invalid placeholder instead of a
          // real 404, which never fires onError. Catch that case by checking whether
          // anything actually decoded.
          if (e.currentTarget.naturalWidth === 0) setAttempt((a) => a + 1);
        }}
      />
    );
  }

  const initials = provider.name
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return <span className="text-[11px] font-bold text-muted-foreground">{initials}</span>;
}

function DomainGroup({
  domain,
  defaultOpen,
  connectedIds,
  onConnect,
}: {
  domain: Domain;
  defaultOpen: boolean;
  connectedIds: Set<string>;
  onConnect: (provider: Provider, domain: Domain) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="panel mb-4 overflow-hidden p-0">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          <span className="flex items-center gap-2">
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform duration-200",
                open ? "rotate-0" : "-rotate-90",
              )}
            />
            <span className="font-display text-sm font-semibold">{domain.label}</span>
          </span>
          <span className="mono text-xs text-muted-foreground">({domain.providers.length})</span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="grid gap-4 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-4">
          {domain.providers.map((provider) => {
            const isConnected = connectedIds.has(provider.id);
            return (
              <div key={provider.id} className="panel flex flex-col justify-between gap-3 p-4">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted/60">
                    <ProviderIcon provider={provider} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{provider.name}</p>
                    <Pill variant={isConnected ? "success" : "neutral"} className="mt-1">
                      {isConnected ? "Connected" : "Not connected"}
                    </Pill>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="mono text-[11px] text-muted-foreground">
                    {isConnected ? "Synced just now" : "Not synced"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onConnect(provider, domain)}
                    className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    <Plug className="size-3" />
                    {isConnected ? "Manage" : "Connect"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function IntegrationHubPage() {
  const [activeSelection, setActiveSelection] = useState<{ provider: Provider; domain: Domain } | null>(
    null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [connectedIds, setConnectedIds] = useState<Set<string>>(new Set());

  function selectProvider(provider: Provider, domain: Domain) {
    setActiveSelection({ provider, domain });
    setPickerOpen(false);
  }

  function markConnected(providerId: string) {
    setConnectedIds((prev) => {
      const next = new Set(prev);
      next.add(providerId);
      return next;
    });
  }

  const connectedCount = connectedIds.size;
  const coverage = totalProviders > 0 ? Math.round((connectedCount / totalProviders) * 100) : 0;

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
              <Pill variant="neutral">{totalProviders} integrations</Pill>
              <Pill variant="neutral">{connectedCount} connected</Pill>
              <Pill variant="success">0 errors</Pill>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm"
        >
          Add integration
        </button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Total integrations" value={String(totalProviders)} />
        <Metric label="Connected" value={String(connectedCount)} hint={`${coverage}% coverage`} />
        <Metric label="Errors" value="0" hint="All healthy" trend="up" />
        <Metric label="Data freshness" value="< 5m" hint="Syncing: 0" />
      </div>

      <div className="relative mb-5 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search integrations..." className="pl-9" />
      </div>

      <SectionTitle
        title="Integrations by domain"
        description={`${domains.length} domains \u00b7 ${totalProviders} providers`}
      />

      {domains.map((domain, i) => (
        <DomainGroup
          key={domain.key}
          domain={domain}
          defaultOpen={i === 0}
          connectedIds={connectedIds}
          onConnect={(provider, d) => selectProvider(provider, d)}
        />
      ))}

      <CommandDialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <CommandInput placeholder="Search providers..." />
        <CommandList>
          <CommandEmpty>No provider matches your search.</CommandEmpty>
          {domains.map((domain) => (
            <CommandGroup key={domain.key} heading={domain.label}>
              {domain.providers.map((provider) => (
                <CommandItem
                  key={provider.id}
                  value={provider.name}
                  onSelect={() => selectProvider(provider, domain)}
                >
                  {provider.name}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>

      {activeSelection && (
        <ProviderConfigSheet
          open={Boolean(activeSelection)}
          onOpenChange={(open) => {
            if (!open) setActiveSelection(null);
          }}
          providerId={activeSelection.provider.id}
          providerName={activeSelection.provider.name}
          domainLabel={activeSelection.domain.label}
          onSaved={() => markConnected(activeSelection.provider.id)}
        />
      )}
    </AppShell>
  );
}

export const Route = createFileRoute("/integrations")({
  component: IntegrationHubPage,
});
