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

type ExecutableSpec = {
  id: string;
  label: string;
  description: string;
  icon: string;
  executor: "demo" | "agent" | "approval" | "catalog";
  kind: "trigger" | "action" | "policy" | "approval" | "monitor" | "catalog";
  provider: "valueai" | "bitbucket" | "aws" | "openshift" | "catalog";
  agent?: "scm" | "cloud" | "kubernetes";
  action?: string;
  parameters?: ParameterDefinition[];
};

const executableProvider = (spec: ExecutableSpec): ProviderNodeDefinition => ({
  ...(() => {
    if (spec.provider === "bitbucket") {
      return {
        categoryId: "bitbucket_actions",
        categoryLabel: "Bitbucket",
        plane: "Integration Plane" as const,
      };
    }
    if (spec.provider === "aws") {
      return {
        categoryId: "aws_cloud",
        categoryLabel: "AWS Cloud",
        plane: "Resource Plane" as const,
      };
    }
    if (spec.provider === "openshift") {
      return {
        categoryId: "openshift_delivery",
        categoryLabel: "OpenShift Delivery",
        plane: "Resource Plane" as const,
      };
    }
    if (spec.provider === "catalog") {
      return {
        categoryId: "software_catalog",
        categoryLabel: "Software Catalog",
        plane: "Resource Plane" as const,
      };
    }
    if (spec.kind === "trigger") {
      return {
        categoryId: "workflow_control",
        categoryLabel: "Workflow Control",
        plane: "Dev Plane" as const,
      };
    }
    return {
      categoryId: "governance",
      categoryLabel: "Governance & Approvals",
      plane: "Security Plane" as const,
    };
  })(),
  id: spec.id,
  label: spec.label,
  description: spec.description,
  icon: spec.icon,
  keywords: ["executable", "runtime", spec.provider, spec.action ?? spec.kind],
  nodeType: `orchestra.${spec.executor}.${spec.action ?? spec.id}`,
  parameters: [nodeName, ...(spec.parameters ?? [])],
  inputs: ["verified input"],
  outputs: ["persisted evidence"],
  runtime: {
    executor: spec.executor,
    kind: spec.kind,
    provider: spec.provider,
    ...(spec.agent ? { agent: spec.agent } : {}),
    ...(spec.action ? { action: spec.action } : {}),
  },
});

const requiredText = (id: string, label: string, placeholder: string) =>
  field(id, label, "text", "Braces", true, { placeholder });
const regionField = field("region", "AWS region", "region", "MapPin", true, {
  defaultValue: "us-east-1",
  placeholder: "us-east-1",
});
const repositoryFields = [
  requiredText("workspace", "Bitbucket workspace", "sl-project"),
  requiredText("repository", "Repository slug", "customer-api"),
  requiredText("service_name", "Service name", "customer-api"),
  requiredText("owner", "Owner", "team-platform"),
];
const containerFields = [
  ...repositoryFields,
  field("workload_type", "Workload type", "select", "Boxes", true, {
    options: [
      option("Vite frontend", "vite-frontend"),
      option("FastAPI backend", "fastapi-backend"),
    ],
  }),
  requiredText("image_repository", "Container image", "docker.io/team/customer-api"),
  requiredText("health_path", "Health path", "/health"),
];
const databaseFields = [
  requiredText("database_name", "Database name", "orders-db"),
  requiredText("owner", "Owner", "team-orders"),
  field("engine", "Database engine", "select", "Database", true, {
    options: [option("MySQL", "mysql"), option("PostgreSQL", "postgresql")],
    defaultValue: "mysql",
  }),
  requiredText("instance_class", "Instance class", "db.t3.micro"),
  regionField,
];
const twoTierFields = [
  requiredText("service_name", "Service name", "customer-app"),
  requiredText("owner", "Owner", "team-platform"),
  regionField,
  requiredText("ec2_instance_type", "EC2 instance type", "t3.micro"),
  requiredText("db_instance_class", "RDS instance class", "db.t3.micro"),
  field("cost_acknowledgement", "Free Tier usage acknowledged", "select", "BadgeDollarSign", true, {
    defaultValue: "accepted",
    options: [option("Accepted", "accepted")],
  }),
];

const executableActions: ProviderNodeDefinition[] = [
  executableProvider({
    id: "orchestra_manual_trigger",
    label: "Manual trigger",
    description: "Start a workflow from the canvas with its saved node configuration.",
    icon: "Radio",
    executor: "demo",
    kind: "trigger",
    provider: "valueai",
  }),
  executableProvider({
    id: "orchestra_policy_check",
    label: "Platform policy check",
    description: "Run a deterministic policy gate and persist its evidence.",
    icon: "ShieldCheck",
    executor: "demo",
    kind: "policy",
    provider: "valueai",
  }),
  executableProvider({
    id: "orchestra_approval",
    label: "Human approval",
    description: "Pause the run until an approver reviews and decides on the exact plan.",
    icon: "UserCheck",
    executor: "approval",
    kind: "approval",
    provider: "valueai",
    parameters: [
      requiredText("approval_summary", "Approval request", "Approve the exact generated plan"),
    ],
  }),
  executableProvider({
    id: "scm_inspect_repository",
    label: "Inspect Bitbucket repository",
    description: "Read repository identity, branch, ownership, and metadata through the SCM agent.",
    icon: "bitbucket",
    executor: "agent",
    kind: "action",
    provider: "bitbucket",
    agent: "scm",
    action: "inspect_repository",
    parameters: repositoryFields,
  }),
  executableProvider({
    id: "scm_plan_container_delivery",
    label: "Plan container delivery",
    description: "Generate the exact repository files and governed delivery plan without mutation.",
    icon: "bitbucket",
    executor: "agent",
    kind: "action",
    provider: "bitbucket",
    agent: "scm",
    action: "plan_container_delivery",
    parameters: containerFields,
  }),
  executableProvider({
    id: "scm_prepare_container_pr",
    label: "Open container baseline pull request",
    description:
      "Apply the approved repository plan on a branch and open a Bitbucket pull request.",
    icon: "bitbucket",
    executor: "agent",
    kind: "action",
    provider: "bitbucket",
    agent: "scm",
    action: "prepare_container_pull_request",
    parameters: containerFields,
  }),
  executableProvider({
    id: "scm_wait_for_pipeline",
    label: "Monitor Bitbucket Pipeline",
    description:
      "Read the pipeline started from the delivery commit until it reaches a final state.",
    icon: "bitbucket",
    executor: "agent",
    kind: "monitor",
    provider: "bitbucket",
    agent: "scm",
    action: "wait_for_pipeline",
    parameters: repositoryFields.slice(0, 2),
  }),
  executableProvider({
    id: "aws_plan_database",
    label: "Plan managed database",
    description: "Author and live-validate the exact Free Tier-targeted RDS CloudFormation plan.",
    icon: "aws",
    executor: "agent",
    kind: "action",
    provider: "aws",
    agent: "cloud",
    action: "plan_managed_database",
    parameters: databaseFields,
  }),
  executableProvider({
    id: "aws_apply_database",
    label: "Submit managed database",
    description: "Submit only the approved and hash-matched database CloudFormation template.",
    icon: "aws",
    executor: "agent",
    kind: "action",
    provider: "aws",
    agent: "cloud",
    action: "apply_managed_database",
    parameters: databaseFields,
  }),
  executableProvider({
    id: "aws_monitor_database",
    label: "Monitor managed database",
    description: "Read CloudFormation events until the database stack reaches a terminal state.",
    icon: "aws",
    executor: "agent",
    kind: "monitor",
    provider: "aws",
    agent: "cloud",
    action: "get_managed_database_status",
    parameters: [databaseFields[0]!, regionField],
  }),
  executableProvider({
    id: "aws_plan_two_tier",
    label: "Plan two-tier AWS stack",
    description: "Author and live-validate VPC, EC2, RDS, S3, IAM, and security resources.",
    icon: "aws",
    executor: "agent",
    kind: "action",
    provider: "aws",
    agent: "cloud",
    action: "plan_two_tier_stack",
    parameters: twoTierFields,
  }),
  executableProvider({
    id: "aws_apply_two_tier",
    label: "Submit two-tier AWS stack",
    description: "Submit only the approved and hash-matched two-tier CloudFormation template.",
    icon: "aws",
    executor: "agent",
    kind: "action",
    provider: "aws",
    agent: "cloud",
    action: "apply_two_tier_stack",
    parameters: twoTierFields,
  }),
  executableProvider({
    id: "aws_monitor_two_tier",
    label: "Monitor two-tier AWS stack",
    description:
      "Continuously read CloudFormation status and events to keep progress in Orchestra.",
    icon: "aws",
    executor: "agent",
    kind: "monitor",
    provider: "aws",
    agent: "cloud",
    action: "get_two_tier_stack_status",
    parameters: [twoTierFields[0]!, regionField],
  }),
  executableProvider({
    id: "openshift_apply_delivery",
    label: "Apply OpenShift delivery resources",
    description: "Apply the approved Deployment, Service, and Route through the Kubernetes agent.",
    icon: "openshift",
    executor: "agent",
    kind: "action",
    provider: "openshift",
    agent: "kubernetes",
    action: "apply_delivery_resources",
    parameters: [
      requiredText("service_name", "Service name", "customer-api"),
      requiredText("environment", "Environment or namespace", "development"),
    ],
  }),
  executableProvider({
    id: "catalog_register_component",
    label: "Register software component",
    description: "Persist the inspected repository as an owned component in the software catalog.",
    icon: "Library",
    executor: "catalog",
    kind: "catalog",
    provider: "catalog",
    action: "register_component",
    parameters: [...repositoryFields, requiredText("runtime", "Runtime", "kubernetes")],
  }),
];

const integrationCategories: OrchestratorCategoryDefinition[] = [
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

const runtimeCategory = (
  id: string,
  label: string,
  description: string,
  icon: string,
  plane: WorkflowPlane,
  keywords: string[],
): OrchestratorCategoryDefinition => ({
  id,
  label,
  description,
  icon,
  plane,
  keywords,
  providers: executableActions.filter((provider) => provider.categoryId === id),
});

const mergedIntegrationCategories = integrationCategories.map((category) => ({
  ...category,
  providers: [
    ...executableActions.filter((provider) => provider.categoryId === category.id),
    ...category.providers,
  ],
}));

export const orchestratorCategories: OrchestratorCategoryDefinition[] = [
  runtimeCategory(
    "workflow_control",
    "Workflow Control",
    "Start and control executable workflows.",
    "Workflow",
    "Dev Plane",
    ["trigger", "start", "workflow", "runtime"],
  ),
  runtimeCategory(
    "bitbucket_actions",
    "Bitbucket",
    "Inspect repositories, prepare governed delivery changes, and monitor pipelines.",
    "GitBranch",
    "Integration Plane",
    ["bitbucket", "scm", "repository", "pull request", "pipeline"],
  ),
  ...mergedIntegrationCategories,
  runtimeCategory(
    "aws_cloud",
    "AWS Cloud",
    "Plan, approve, provision, and monitor AWS infrastructure through the cloud agent.",
    "Cloud",
    "Resource Plane",
    ["aws", "cloud", "cloudformation", "rds", "ec2", "s3"],
  ),
  runtimeCategory(
    "openshift_delivery",
    "OpenShift Delivery",
    "Apply approved workload resources through the Kubernetes agent.",
    "Boxes",
    "Resource Plane",
    ["openshift", "kubernetes", "deployment", "service", "route"],
  ),
  runtimeCategory(
    "software_catalog",
    "Software Catalog",
    "Register inspected services and ownership metadata in the platform catalog.",
    "Library",
    "Resource Plane",
    ["catalog", "component", "service", "ownership"],
  ),
  runtimeCategory(
    "governance",
    "Governance & Approvals",
    "Apply platform policy and require explicit human approval before mutations.",
    "ShieldCheck",
    "Security Plane",
    ["policy", "approval", "governance", "gate"],
  ),
];

export const workflowCatalog: CatalogBranch[] = [
  {
    id: "dev-control",
    label: "DEV CONTROL",
    icon: "Code2",
    categories: orchestratorCategories.filter((category) => category.plane === "Dev Plane"),
  },
  {
    id: "integration-plane",
    label: "INTEGRATION PLANE",
    icon: "Network",
    categories: orchestratorCategories.filter((category) => category.plane === "Integration Plane"),
  },
  {
    id: "resource-plane",
    label: "RESOURCE PLANE",
    icon: "Layers",
    categories: orchestratorCategories.filter((category) => category.plane === "Resource Plane"),
  },
  {
    id: "security-plane",
    label: "SECURITY PLANE",
    icon: "ShieldCheck",
    categories: orchestratorCategories.filter((category) => category.plane === "Security Plane"),
  },
  {
    id: "observability",
    label: "OBSERVABILITY",
    icon: "Activity",
    categories: orchestratorCategories.filter(
      (category) => category.plane === "Observability Plane",
    ),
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
