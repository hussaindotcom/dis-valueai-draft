import type {
  CatalogBranch,
  OrchestratorCategoryDefinition,
  ParameterDefinition,
  ParameterOption,
  ParameterType,
  ProviderNodeDefinition,
  WorkflowNodeConfiguration,
  WorkflowNodeData,
  WorkflowPlane,
} from "./types";

const option = (label: string, value: string): ParameterOption => ({ label, value });

const field = (
  id: string,
  label: string,
  type: ParameterType,
  icon: string,
  required = false,
  extras: Partial<ParameterDefinition> = {},
): ParameterDefinition => ({ id, label, type, icon, required, ...extras });

const nodeName = field("nodeName", "Node name", "text", "Tag", true, {
  placeholder: "A clear workflow step name",
  description: "Displayed on the workflow canvas.",
});
const credential = (technology: string) =>
  field("credentialReference", "Credential reference", "credential-reference", "KeyRound", true, {
    placeholder: `${technology.toLowerCase()}-credential-01`,
    description: "Reference only. Secrets are never stored in this workflow.",
  });
const operation = (options: ParameterOption[]) =>
  field("operation", "Operation", "select", "ListFilter", true, { options });

const categoryParameters: Record<string, ParameterDefinition[]> = {
  scm: [
    nodeName,
    field("repository", "Repository", "repository", "BookOpen", true, {
      placeholder: "organization/repository",
    }),
    field("repositoryUrl", "Repository URL", "url", "Link", true, {
      placeholder: "https://github.com/organization/repository",
    }),
    field("branch", "Default branch or ref", "branch", "GitBranch", true, {
      placeholder: "main",
    }),
    operation([
      option("Clone", "clone"),
      option("Read repository", "read"),
      option("Create branch", "create_branch"),
      option("Commit", "commit"),
      option("Create pull request", "create_pull_request"),
      option("Trigger from push", "trigger_push"),
    ]),
    credential("SCM"),
  ],
  ci: [
    nodeName,
    field("serviceUrl", "Server or service URL", "url", "Link", true, {
      placeholder: "https://ci.example.com",
    }),
    field("pipeline", "Pipeline or job name", "text", "Workflow", true, {
      placeholder: "frontend-build",
    }),
    field("repository", "Repository", "repository", "BookOpen", true, {
      placeholder: "organization/repository",
    }),
    field("branch", "Branch or ref", "branch", "GitBranch", true, { placeholder: "main" }),
    field("buildParameters", "Build parameters", "key-value", "Braces", false, {
      description: "Non-sensitive environment values passed to the build.",
    }),
    credential("CI"),
  ],
  cd: [
    nodeName,
    field("serverUrl", "Server URL", "url", "Link", true, {
      placeholder: "https://deploy.example.com",
    }),
    field("application", "Application name", "text", "Box", true),
    field("environment", "Target environment", "environment", "Layers", true, {
      options: [
        option("Development", "dev"),
        option("Staging", "staging"),
        option("Production", "prod"),
      ],
    }),
    field("namespace", "Namespace", "namespace", "Boxes", true, { placeholder: "value-ai" }),
    field("strategy", "Synchronization strategy", "select", "RefreshCw", true, {
      options: [
        option("Automatic", "automatic"),
        option("Manual", "manual"),
        option("Canary", "canary"),
      ],
    }),
    field("prune", "Prune removed resources", "boolean", "Trash2", false, { defaultValue: false }),
    credential("CD"),
  ],
  sast: [
    nodeName,
    field("serviceUrl", "Service URL", "url", "Link", true),
    field("projectKey", "Project key", "text", "Fingerprint", true),
    field("repository", "Repository", "repository", "BookOpen", true),
    field("scanTargets", "Scan targets", "multi-select", "FileSearch", true, {
      options: [
        option("Source", "source"),
        option("Dependencies", "dependencies"),
        option("IaC", "iac"),
      ],
    }),
    field("severityThreshold", "Severity threshold", "select", "ShieldAlert", true, {
      options: [option("Critical", "critical"), option("High", "high"), option("Medium", "medium")],
    }),
    credential("SAST"),
  ],
  runtime_security: [
    nodeName,
    field("endpoint", "Endpoint", "url", "Link", true),
    field("clusterReference", "Cluster reference", "text", "Server", true),
    field("namespace", "Namespace", "namespace", "Boxes", true),
    field("securityPolicy", "Security policy", "text", "ShieldCheck", true),
    credential("runtime security"),
  ],
  image_scan: [
    nodeName,
    field("registry", "Registry", "url", "Container", true, {
      placeholder: "https://registry.example.com",
    }),
    field("repository", "Repository", "repository", "BookOpen", true),
    field("imageName", "Image name", "text", "Box", true),
    field("imageTag", "Image tag", "text", "Tag", true, { placeholder: "latest" }),
    field("severityThreshold", "Severity threshold", "select", "ShieldAlert", true, {
      options: [option("Critical", "critical"), option("High", "high"), option("Medium", "medium")],
    }),
    credential("image registry"),
  ],
  kubernetes: [
    nodeName,
    field("clusterReference", "Cluster reference", "text", "Server", true),
    field("environment", "Environment", "environment", "Layers", true, {
      options: [
        option("Development", "dev"),
        option("Staging", "staging"),
        option("Production", "prod"),
      ],
    }),
    field("region", "Region", "region", "MapPin", true, { placeholder: "us-east-1" }),
    field("namespace", "Namespace", "namespace", "Boxes", true, { placeholder: "default" }),
    field("manifestSource", "Manifest or Helm reference", "text", "FileCode", true),
    operation([option("Apply", "apply"), option("Upgrade", "upgrade"), option("Delete", "delete")]),
    credential("cluster"),
  ],
  artifactory: [
    nodeName,
    field("serviceUrl", "Service URL", "url", "Link", true),
    field("repositoryName", "Repository name", "repository", "BookOpen", true),
    field("packageFormat", "Package format", "select", "Package", true, {
      options: [
        option("npm", "npm"),
        option("Maven", "maven"),
        option("Docker", "docker"),
        option("Generic", "generic"),
      ],
    }),
    field("artifactPath", "Artifact path", "text", "Folder", true),
    operation([
      option("Publish", "publish"),
      option("Download", "download"),
      option("Promote", "promote"),
    ]),
    credential("artifact repository"),
  ],
  project_management: [
    nodeName,
    field("serviceUrl", "Service URL", "url", "Link", true),
    field("organization", "Organization or workspace", "text", "Building2", true),
    field("project", "Project", "text", "FolderKanban", true),
    operation([
      option("Create item", "create"),
      option("Update item", "update"),
      option("Read item", "read"),
    ]),
    field("issueType", "Issue or work-item type", "select", "ListChecks", true, {
      options: [option("Story", "story"), option("Task", "task"), option("Bug", "bug")],
    }),
    credential("project management"),
  ],
  itsm: [
    nodeName,
    field("instanceUrl", "Instance URL", "url", "Link", true),
    field("service", "Service or project", "text", "Headset", true),
    field("requestType", "Request type", "select", "ClipboardList", true, {
      options: [
        option("Change", "change"),
        option("Incident", "incident"),
        option("Service request", "service_request"),
      ],
    }),
    field("priority", "Priority", "select", "Flag", true, {
      options: [
        option("Critical", "1"),
        option("High", "2"),
        option("Medium", "3"),
        option("Low", "4"),
      ],
    }),
    credential("ITSM"),
  ],
  dev_productivity: [
    nodeName,
    field("repository", "Repository", "repository", "BookOpen", true),
    field("workspace", "Workspace", "text", "Folder", true),
    field("agentMode", "Agent mode", "select", "Bot", true, {
      options: [
        option("Assist", "assist"),
        option("Plan", "plan"),
        option("Implement", "implement"),
        option("Review", "review"),
      ],
    }),
    field("instruction", "Instruction", "textarea", "MessageSquareText", true, {
      placeholder: "Describe the task for the agent",
    }),
    credential("AI integration"),
  ],
  monitoring: [
    nodeName,
    field("endpoint", "Endpoint", "url", "Link", true),
    field("environment", "Environment", "environment", "Layers", true, {
      options: [
        option("Development", "dev"),
        option("Staging", "staging"),
        option("Production", "prod"),
      ],
    }),
    field("serviceName", "Service or application name", "text", "Activity", true),
    field("integrationType", "Integration type", "select", "Cable", true, {
      options: [
        option("Metrics", "metrics"),
        option("Logs", "logs"),
        option("Traces", "traces"),
        option("Alerts", "alerts"),
      ],
    }),
    field("query", "Query", "textarea", "SearchCode", false),
    credential("monitoring"),
  ],
};

type ProviderSpec = {
  id: string;
  label: string;
  icon: string;
  description?: string;
  keywords?: string[];
  parameters?: ParameterDefinition[];
  omitParameters?: string[];
};

function mergeParameters(categoryId: string, spec: ProviderSpec) {
  const overrides = new Map((spec.parameters ?? []).map((parameter) => [parameter.id, parameter]));
  const omitted = new Set(spec.omitParameters ?? []);
  const merged = (categoryParameters[categoryId] ?? [])
    .filter((parameter) => !omitted.has(parameter.id))
    .map((parameter) => overrides.get(parameter.id) ?? parameter);
  const baseIds = new Set(merged.map((parameter) => parameter.id));
  return [...merged, ...(spec.parameters ?? []).filter((parameter) => !baseIds.has(parameter.id))];
}

function makeCategory(
  id: string,
  label: string,
  description: string,
  icon: string,
  plane: WorkflowPlane,
  keywords: string[],
  specs: ProviderSpec[],
): OrchestratorCategoryDefinition {
  const providers = specs.map((spec): ProviderNodeDefinition => ({
    id: spec.id,
    label: spec.label,
    categoryId: id,
    categoryLabel: label,
    plane,
    description: spec.description ?? `${spec.label} integration for ${label}.`,
    icon: spec.icon,
    keywords: [...keywords, ...(spec.keywords ?? []), spec.id, spec.label],
    nodeType: `orchestrator.${id}.${spec.id}`,
    parameters: mergeParameters(id, spec),
    inputs: ["input"],
    outputs: ["output"],
  }));
  return { id, label, description, icon, keywords, plane, providers };
}

export const orchestratorCategories: OrchestratorCategoryDefinition[] = [
  makeCategory(
    "scm",
    "SCM Source Control",
    "Repositories, branches, and pull requests.",
    "GitBranch",
    "Integration Plane",
    ["source", "repository", "git"],
    [
      { id: "bitbucket", label: "Bitbucket", icon: "bitbucket" },
      { id: "github", label: "GitHub", icon: "github" },
      { id: "gitlab", label: "GitLab", icon: "gitlab" },
      { id: "azure_repos", label: "Azure Repos", icon: "azure" },
      { id: "aws_codecommit", label: "AWS CodeCommit", icon: "aws", keywords: ["amazon"] },
    ],
  ),
  makeCategory(
    "ci",
    "CI (Continuous Integration)",
    "Build, test, and package source changes.",
    "Workflow",
    "Integration Plane",
    ["build", "test", "pipeline"],
    [
      { id: "jenkins", label: "Jenkins", icon: "jenkins" },
      { id: "tekton", label: "Tekton", icon: "tekton" },
      { id: "harness", label: "Harness", icon: "harness" },
      { id: "bamboo", label: "Bamboo", icon: "bamboo" },
      { id: "aws_codebuild", label: "AWS CodeBuild", icon: "aws", keywords: ["amazon"] },
      {
        id: "github_actions",
        label: "GitHub Actions",
        icon: "github_actions",
        parameters: [
          field("workflowFile", "Workflow file", "text", "FileCode", true, {
            placeholder: ".github/workflows/build.yml",
          }),
        ],
        omitParameters: ["serviceUrl", "pipeline"],
      },
    ],
  ),
  makeCategory(
    "cd",
    "CD (Continuous Deployment)",
    "Promote and deploy release artifacts.",
    "Rocket",
    "Integration Plane",
    ["deploy", "delivery", "gitops"],
    [
      { id: "argocd", label: "Argo CD", icon: "argocd" },
      { id: "flux", label: "Flux", icon: "flux" },
    ],
  ),
  makeCategory(
    "sast",
    "SAST (Static Application Security Testing)",
    "Scan source for security and quality issues.",
    "FileSearch",
    "Security Plane",
    ["security", "static", "scan"],
    [
      { id: "sonarqube", label: "SonarQube", icon: "sonarqube" },
      { id: "checkmarx", label: "Checkmarx", icon: "checkmarx" },
      {
        id: "aws_security",
        label: "AWS Security",
        icon: "aws",
        keywords: ["amazon", "security hub"],
      },
    ],
  ),
  makeCategory(
    "runtime_security",
    "Runtime Security",
    "Protect workloads while they execute.",
    "ShieldCheck",
    "Security Plane",
    ["security", "runtime", "threat"],
    [
      { id: "blackduck", label: "Black Duck", icon: "blackduck" },
      { id: "falco", label: "Falco", icon: "falco" },
    ],
  ),
  makeCategory(
    "image_scan",
    "Image Scan",
    "Inspect container images for vulnerabilities.",
    "ScanSearch",
    "Security Plane",
    ["security", "container", "vulnerability"],
    [
      { id: "prisma_cloud", label: "Prisma Cloud", icon: "prisma" },
      { id: "aws_ecr", label: "AWS ECR", icon: "aws", keywords: ["amazon", "registry"] },
      { id: "trivy", label: "Trivy", icon: "trivy" },
    ],
  ),
  makeCategory(
    "kubernetes",
    "Kubernetes",
    "Deploy and reconcile container workloads.",
    "Boxes",
    "Resource Plane",
    ["kube", "k8s", "cluster", "cloud"],
    [
      {
        id: "openshift",
        label: "OpenShift",
        icon: "openshift",
        parameters: [
          field("cloudProvider", "Cloud provider", "select", "Cloud", true, {
            options: [
              option("On-premises", "on_prem"),
              option("AWS", "aws"),
              option("Azure", "azure"),
              option("Google Cloud", "gcp"),
            ],
          }),
        ],
      },
      {
        id: "eks",
        label: "Amazon EKS",
        icon: "aws",
        keywords: ["aws", "amazon"],
        parameters: [
          field("cloudProvider", "Cloud provider", "select", "Cloud", true, {
            defaultValue: "aws",
            options: [option("AWS", "aws")],
          }),
        ],
      },
      {
        id: "aks",
        label: "Azure AKS",
        icon: "azure",
        keywords: ["microsoft"],
        parameters: [
          field("cloudProvider", "Cloud provider", "select", "Cloud", true, {
            defaultValue: "azure",
            options: [option("Azure", "azure")],
          }),
        ],
      },
      {
        id: "gke",
        label: "Google GKE",
        icon: "google_cloud",
        keywords: ["gcp"],
        parameters: [
          field("cloudProvider", "Cloud provider", "select", "Cloud", true, {
            defaultValue: "gcp",
            options: [option("Google Cloud", "gcp")],
          }),
        ],
      },
      { id: "rancher", label: "Rancher", icon: "rancher" },
    ],
  ),
  makeCategory(
    "artifactory",
    "Artifactory",
    "Store, retrieve, and promote build artifacts.",
    "Package",
    "Integration Plane",
    ["artifact", "package", "registry"],
    [
      { id: "jfrog", label: "JFrog", icon: "jfrog" },
      { id: "nexus", label: "Nexus", icon: "nexus" },
      { id: "azure_artifacts", label: "Azure Artifacts", icon: "azure" },
      { id: "aws_codeartifact", label: "AWS CodeArtifact", icon: "aws", keywords: ["amazon"] },
    ],
  ),
  makeCategory(
    "project_management",
    "Project Management",
    "Coordinate delivery work and engineering issues.",
    "ListChecks",
    "Integration Plane",
    ["project", "issue", "work item"],
    [
      { id: "jira", label: "Jira", icon: "jira" },
      { id: "azure_boards", label: "Azure Boards", icon: "azure" },
    ],
  ),
  makeCategory(
    "itsm",
    "ITSM (Service Management)",
    "Manage changes, incidents, and service requests.",
    "Headset",
    "Integration Plane",
    ["service", "change", "incident"],
    [
      { id: "servicenow", label: "ServiceNow", icon: "servicenow" },
      { id: "jira_service_management", label: "Jira Service Management", icon: "jira" },
    ],
  ),
  makeCategory(
    "dev_productivity",
    "Developer Productivity",
    "Run AI-assisted engineering tasks.",
    "Gauge",
    "Dev Plane",
    ["developer", "agent", "ai", "productivity"],
    [
      { id: "copilot", label: "GitHub Copilot", icon: "github_copilot" },
      { id: "cursor", label: "Cursor", icon: "cursor" },
      { id: "codex", label: "OpenAI Codex", icon: "openai", keywords: ["openai"] },
    ],
  ),
  makeCategory(
    "monitoring",
    "Monitoring",
    "Configure metrics, logs, traces, and alerts.",
    "Activity",
    "Observability Plane",
    ["monitoring", "observability", "metrics", "logs", "alerts"],
    [
      { id: "grafana", label: "Grafana", icon: "grafana" },
      { id: "prometheus", label: "Prometheus", icon: "prometheus" },
      { id: "datadog", label: "Datadog", icon: "datadog" },
      {
        id: "elk",
        label: "ELK",
        icon: "elastic",
        keywords: ["elasticsearch", "logstash", "kibana"],
      },
    ],
  ),
];

export const workflowCatalog: CatalogBranch[] = [
  {
    id: "dev-plane",
    label: "Dev Plane",
    icon: "Code2",
    buttonOnly: true,
  },
  {
    id: "integration-plane",
    label: "Integration Plane",
    icon: "Cable",
    children: [
      {
        id: "value-ai",
        label: "VALUE AI",
        icon: "Sparkles",
        children: [
          {
            id: "orchestrator",
            label: "Orchestrator",
            icon: "Network",
            children: [
              {
                id: "functionality",
                label: "Functionality",
                heading: true,
                categories: orchestratorCategories,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "resource-plane",
    label: "Resource Plane",
    icon: "Boxes",
    buttonOnly: true,
  },
  {
    id: "security-plane",
    label: "Security Plane",
    icon: "ShieldCheck",
    buttonOnly: true,
  },
  {
    id: "observability-plane",
    label: "Observability Plane",
    icon: "Activity",
    buttonOnly: true,
  },
];

export function findProvider(providerId: string) {
  for (const category of orchestratorCategories) {
    const provider = category.providers.find((item) => item.id === providerId);
    if (provider) return provider;
  }
  return undefined;
}

export function createConfiguredNodeData(
  provider: ProviderNodeDefinition,
  config: WorkflowNodeConfiguration,
): WorkflowNodeData {
  return {
    providerId: provider.id,
    providerLabel: provider.label,
    categoryId: provider.categoryId,
    categoryLabel: provider.categoryLabel,
    nodeType: provider.nodeType,
    plane: provider.plane,
    description: provider.description,
    icon: provider.icon,
    config,
    configurationStatus: "configured",
    inputs: provider.inputs,
    outputs: provider.outputs,
    ...(provider.logoPath ? { logoPath: provider.logoPath } : {}),
    ...(provider.logoUrl ? { logoUrl: provider.logoUrl } : {}),
  };
}

export function createUnconfiguredNodeData(provider: ProviderNodeDefinition): WorkflowNodeData {
  return {
    ...createConfiguredNodeData(provider, {}),
    configurationStatus: "unconfigured",
  };
}
