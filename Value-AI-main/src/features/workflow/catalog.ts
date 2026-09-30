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

const requiredText = (id: string, label: string, placeholder: string) =>
  field(id, label, "text", "Braces", true, { placeholder });

const credential = (technology: string) =>
  field("credentialReference", "Credential reference", "credential-reference", "KeyRound", true, {
    placeholder: `${technology.toLowerCase()}-credential-01`,
    description: "Reference only. Secrets are managed outside the workflow definition.",
  });

const regionField = field("region", "AWS region", "region", "MapPin", true, {
  defaultValue: "us-east-1",
  placeholder: "us-east-1",
});

const bitbucketRepositoryFields = [
  requiredText("workspace", "Bitbucket workspace", "sl-project"),
  requiredText("repository", "Repository slug", "customer-api"),
  requiredText("service_name", "Service name", "customer-api"),
  requiredText("owner", "Owner", "team-platform"),
];

const genericRepositoryFields = (provider: "GitHub" | "GitLab") => [
  requiredText("organization", `${provider} organization`, "team-platform"),
  requiredText("repository", "Repository", "customer-api"),
  requiredText("branch", "Branch", "main"),
  credential(provider),
];

const containerFields = [
  ...bitbucketRepositoryFields,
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

type ExecutableSpec = {
  id: string;
  label: string;
  categoryId: string;
  categoryLabel: string;
  plane: WorkflowPlane;
  description: string;
  icon: string;
  executor: "demo" | "platform" | "agent" | "approval" | "catalog";
  kind: "trigger" | "action" | "policy" | "approval" | "monitor" | "catalog";
  provider: "valueai" | "bitbucket" | "aws" | "openshift" | "catalog";
  agent?: "scm" | "cloud" | "kubernetes";
  action?: string;
  parameters?: ParameterDefinition[];
  keywords?: string[];
  includeNodeName?: boolean;
};

const executableProvider = (spec: ExecutableSpec): ProviderNodeDefinition => ({
  id: spec.id,
  label: spec.label,
  categoryId: spec.categoryId,
  categoryLabel: spec.categoryLabel,
  plane: spec.plane,
  description: spec.description,
  icon: spec.icon,
  keywords: [
    "configurable",
    "workflow",
    spec.provider,
    spec.action ?? spec.kind,
    ...(spec.keywords ?? []),
  ],
  nodeType: `orchestra.${spec.executor}.${spec.action ?? spec.id}`,
  parameters: [...(spec.includeNodeName === false ? [] : [nodeName]), ...(spec.parameters ?? [])],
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

const category = (
  id: string,
  label: string,
  description: string,
  icon: string,
  plane: WorkflowPlane,
  providers: ProviderNodeDefinition[],
  keywords: string[] = [],
): OrchestratorCategoryDefinition => ({
  id,
  label,
  description,
  icon,
  plane,
  providers,
  keywords,
});

const manualTrigger = executableProvider({
  id: "orchestra_manual_trigger",
  label: "Manual trigger",
  categoryId: "dev_plane_capabilities",
  categoryLabel: "Dev Plane Capabilities",
  plane: "Dev Plane",
  description: "Start a workflow from the canvas with its saved node configuration.",
  icon: "Radio",
  executor: "demo",
  kind: "trigger",
  provider: "valueai",
});

const scoreDevCapability = executableProvider({
  id: "score_dev_capability",
  label: "Score development capability",
  categoryId: "dev_plane_capabilities",
  categoryLabel: "Dev Plane Capabilities",
  plane: "Dev Plane",
  description: "Configure a Score workload capability for the developer plane.",
  icon: "Gauge",
  executor: "demo",
  kind: "action",
  provider: "valueai",
  action: "configure_score_dev_capability",
  parameters: [
    requiredText("score_file", "Score file", "score.yaml"),
    requiredText("workload", "Workload name", "customer-api"),
    requiredText("capability", "Capability", "build-and-release"),
  ],
  keywords: ["score", "developer", "capability"],
});

const inspectBitbucket = executableProvider({
  id: "scm_inspect_repository",
  label: "Bitbucket",
  categoryId: "git_inspect",
  categoryLabel: "Inspect",
  plane: "Integration Plane",
  description: "Inspect Bitbucket repository identity, branch, ownership, and metadata.",
  icon: "bitbucket",
  executor: "agent",
  kind: "action",
  provider: "bitbucket",
  agent: "scm",
  action: "inspect_repository",
  parameters: bitbucketRepositoryFields,
  keywords: ["git", "inspect", "repository"],
});

const inspectGithub = executableProvider({
  id: "github_inspect_repository",
  label: "GitHub",
  categoryId: "git_inspect",
  categoryLabel: "Inspect",
  plane: "Integration Plane",
  description: "Configure a GitHub repository inspection step.",
  icon: "github",
  executor: "demo",
  kind: "action",
  provider: "valueai",
  action: "inspect_github_repository",
  parameters: genericRepositoryFields("GitHub"),
  keywords: ["git", "inspect", "repository"],
});

const inspectGitlab = executableProvider({
  id: "gitlab_inspect_repository",
  label: "GitLab",
  categoryId: "git_inspect",
  categoryLabel: "Inspect",
  plane: "Integration Plane",
  description: "Configure a GitLab repository inspection step.",
  icon: "gitlab",
  executor: "demo",
  kind: "action",
  provider: "valueai",
  action: "inspect_gitlab_repository",
  parameters: genericRepositoryFields("GitLab"),
  keywords: ["git", "inspect", "repository"],
});

const planBitbucket = executableProvider({
  id: "scm_plan_container_delivery",
  label: "Bitbucket",
  categoryId: "git_plan",
  categoryLabel: "Plan",
  plane: "Integration Plane",
  description: "Generate the exact repository files and governed delivery plan without mutation.",
  icon: "bitbucket",
  executor: "agent",
  kind: "action",
  provider: "bitbucket",
  agent: "scm",
  action: "plan_container_delivery",
  parameters: containerFields,
  keywords: ["git", "plan", "delivery"],
});

const pullRequestBitbucket = executableProvider({
  id: "scm_prepare_container_pr",
  label: "Bitbucket",
  categoryId: "git_pull_request",
  categoryLabel: "Pull Request",
  plane: "Integration Plane",
  description: "Apply an approved repository plan on a branch and open a Bitbucket pull request.",
  icon: "bitbucket",
  executor: "agent",
  kind: "action",
  provider: "bitbucket",
  agent: "scm",
  action: "prepare_container_pull_request",
  parameters: containerFields,
  keywords: ["git", "pull request", "delivery"],
});

const monitorBitbucket = executableProvider({
  id: "scm_wait_for_pipeline",
  label: "Bitbucket",
  categoryId: "ci_monitor_pipeline",
  categoryLabel: "Monitor Pipeline",
  plane: "Integration Plane",
  description: "Monitor the Bitbucket Pipeline associated with the delivery commit.",
  icon: "bitbucket",
  executor: "agent",
  kind: "monitor",
  provider: "bitbucket",
  agent: "scm",
  action: "wait_for_pipeline",
  parameters: bitbucketRepositoryFields.slice(0, 2),
  keywords: ["ci", "pipeline", "monitor"],
});

const monitorJenkins = executableProvider({
  id: "jenkins_monitor_pipeline",
  label: "Jenkins",
  categoryId: "ci_monitor_pipeline",
  categoryLabel: "Monitor Pipeline",
  plane: "Integration Plane",
  description: "Configure a Jenkins pipeline monitoring step.",
  icon: "jenkins",
  executor: "demo",
  kind: "monitor",
  provider: "valueai",
  action: "monitor_jenkins_pipeline",
  parameters: [
    field("serverUrl", "Jenkins URL", "url", "Link", true, {
      placeholder: "https://jenkins.example.com",
    }),
    requiredText("job", "Pipeline or job", "customer-api-build"),
    requiredText("branch", "Branch", "main"),
    credential("Jenkins"),
  ],
  keywords: ["ci", "pipeline", "monitor"],
});

const deployToOcp = executableProvider({
  id: "openshift_apply_delivery",
  label: "Bitbucket",
  categoryId: "ci_deploy_ocp",
  categoryLabel: "Deploy to OCP",
  plane: "Integration Plane",
  description: "Deploy the approved Bitbucket delivery resources to OpenShift.",
  icon: "bitbucket",
  executor: "agent",
  kind: "action",
  provider: "openshift",
  agent: "kubernetes",
  action: "apply_delivery_resources",
  parameters: [
    requiredText("service_name", "Service name", "customer-api"),
    requiredText("environment", "Environment or namespace", "development"),
  ],
  keywords: ["ci", "bitbucket", "openshift", "ocp", "deploy"],
});

const backstageIntegration = executableProvider({
  id: "catalog_register_component",
  label: "Register software component",
  categoryId: "backstage_capabilities",
  categoryLabel: "Backstage",
  plane: "Integration Plane",
  description: "Register the inspected repository as an owned software-catalog component.",
  icon: "backstage",
  executor: "catalog",
  kind: "catalog",
  provider: "catalog",
  action: "register_component",
  parameters: [...bitbucketRepositoryFields, requiredText("runtime", "Runtime", "kubernetes")],
  keywords: ["backstage", "catalog", "developer portal"],
});

const scoreResourceCapability = executableProvider({
  id: "score_resource_capability",
  label: "Score resource capability",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Configure a Score resource dependency for the resource plane.",
  icon: "Layers",
  executor: "demo",
  kind: "action",
  provider: "valueai",
  action: "configure_score_resource_capability",
  parameters: [
    requiredText("score_file", "Score file", "score.yaml"),
    requiredText("resource", "Resource name", "orders-database"),
    requiredText("resource_type", "Resource type", "postgres"),
  ],
  keywords: ["score", "resource", "capability"],
});

const awsRdsCredentials = executableProvider({
  id: "aws_rds_credentials",
  label: "AWS-RDS",
  categoryId: "aws_rds",
  categoryLabel: "AWS-RDS",
  plane: "Resource Plane",
  description: "Configure the AWS credentials used by the AWS-RDS resource node.",
  icon: "aws",
  executor: "demo",
  kind: "action",
  provider: "aws",
  action: "configure_aws_rds",
  includeNodeName: false,
  parameters: [
    field("aws_access_key_id", "aws_access_key_id", "secret", "KeyRound", true),
    field("aws_secret_access_key", "aws_secret_access_key", "secret", "KeyRound", true),
  ],
  keywords: ["aws", "rds", "credentials"],
});

const awsPlanDatabase = executableProvider({
  id: "aws_plan_database",
  label: "Plan managed database",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Author and live-validate a Free Tier-targeted RDS CloudFormation plan.",
  icon: "aws",
  executor: "agent",
  kind: "action",
  provider: "aws",
  agent: "cloud",
  action: "plan_managed_database",
  parameters: databaseFields,
});

const awsApplyDatabase = executableProvider({
  id: "aws_apply_database",
  label: "Submit managed database",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Submit only the approved and hash-matched database CloudFormation template.",
  icon: "aws",
  executor: "agent",
  kind: "action",
  provider: "aws",
  agent: "cloud",
  action: "apply_managed_database",
  parameters: databaseFields,
});

const awsMonitorDatabase = executableProvider({
  id: "aws_monitor_database",
  label: "Monitor managed database",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Read CloudFormation events until the database stack reaches a terminal state.",
  icon: "aws",
  executor: "agent",
  kind: "monitor",
  provider: "aws",
  agent: "cloud",
  action: "get_managed_database_status",
  parameters: [databaseFields[0]!, regionField],
});

const awsPlanTwoTier = executableProvider({
  id: "aws_plan_two_tier",
  label: "Plan two-tier AWS stack",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Author and live-validate VPC, EC2, RDS, S3, IAM, and security resources.",
  icon: "aws",
  executor: "agent",
  kind: "action",
  provider: "aws",
  agent: "cloud",
  action: "plan_two_tier_stack",
  parameters: twoTierFields,
});

const awsApplyTwoTier = executableProvider({
  id: "aws_apply_two_tier",
  label: "Submit two-tier AWS stack",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Submit only the approved and hash-matched two-tier CloudFormation template.",
  icon: "aws",
  executor: "agent",
  kind: "action",
  provider: "aws",
  agent: "cloud",
  action: "apply_two_tier_stack",
  parameters: twoTierFields,
});

const awsMonitorTwoTier = executableProvider({
  id: "aws_monitor_two_tier",
  label: "Monitor two-tier AWS stack",
  categoryId: "resource_plane_capabilities",
  categoryLabel: "Resource Plane Capabilities",
  plane: "Resource Plane",
  description: "Read CloudFormation status and events until the stack reaches a terminal state.",
  icon: "aws",
  executor: "agent",
  kind: "monitor",
  provider: "aws",
  agent: "cloud",
  action: "get_two_tier_stack_status",
  parameters: [twoTierFields[0]!, regionField],
});

const policyCheck = executableProvider({
  id: "orchestra_policy_check",
  label: "Platform policy check",
  categoryId: "security_capabilities",
  categoryLabel: "Security Capabilities",
  plane: "Security Plane",
  description: "Run a deterministic policy gate and persist its evidence.",
  icon: "ShieldCheck",
  executor: "demo",
  kind: "policy",
  provider: "valueai",
});

const humanApproval = executableProvider({
  id: "orchestra_approval",
  label: "Human approval",
  categoryId: "security_capabilities",
  categoryLabel: "Security Capabilities",
  plane: "Security Plane",
  description: "Pause the run until an approver reviews and decides on the exact plan.",
  icon: "UserCheck",
  executor: "approval",
  kind: "approval",
  provider: "valueai",
  parameters: [
    requiredText("approval_summary", "Approval request", "Approve the exact generated plan"),
  ],
});

const observeWorkflow = executableProvider({
  id: "orchestra_observe_workflow",
  label: "Observe workflow",
  categoryId: "observability_capabilities",
  categoryLabel: "Observability Capabilities",
  plane: "Observability Plane",
  description: "Configure the service, environment, and signal scope recorded for a workflow.",
  icon: "Activity",
  executor: "demo",
  kind: "monitor",
  provider: "valueai",
  action: "observe_workflow",
  parameters: [
    requiredText("service_name", "Service name", "customer-api"),
    field("environment", "Environment", "environment", "Layers", true, {
      options: [
        option("Development", "dev"),
        option("Staging", "staging"),
        option("Production", "prod"),
      ],
    }),
    field("signals", "Signals", "multi-select", "Activity", true, {
      options: [
        option("Metrics", "metrics"),
        option("Logs", "logs"),
        option("Traces", "traces"),
        option("Alerts", "alerts"),
      ],
    }),
  ],
});

const monitorPlatformProvisioning: ProviderNodeDefinition = {
  ...executableProvider({
    id: "orchestra_monitor_platform_provisioning",
    label: "Monitor platform provisioning",
    categoryId: "platform_capabilities",
    categoryLabel: "Platform",
    plane: "Dev Plane",
    description:
      "Keep the workflow paused while Orchestra polls the configured Score status endpoint, then continue only after provisioning succeeds.",
    icon: "Activity",
    executor: "platform",
    kind: "monitor",
    provider: "valueai",
    action: "poll_score_provisioning_status",
    keywords: ["cluster", "provisioning", "status", "poll", "score"],
  }),
  outputs: [
    "status",
    "checked_at",
    "overall",
    "requests",
    "http_status",
    "bastion_instance_id",
  ],
  outputTypes: {
    status: "string",
    checked_at: "string",
    overall: "object",
    requests: "array",
    http_status: "integer",
    bastion_instance_id: "string",
  },
};

const gitInspect = category(
  "git_inspect",
  "Inspect",
  "Inspect repository metadata through a configured source-control provider.",
  "SearchCode",
  "Integration Plane",
  [inspectBitbucket, inspectGithub, inspectGitlab],
  ["git", "repository", "inspect"],
);

const gitPlan = category(
  "git_plan",
  "Plan",
  "Generate an exact repository delivery plan.",
  "ListChecks",
  "Integration Plane",
  [planBitbucket],
  ["git", "plan"],
);

const gitPullRequest = category(
  "git_pull_request",
  "Pull Request",
  "Create governed repository changes through a pull request.",
  "GitPullRequest",
  "Integration Plane",
  [pullRequestBitbucket],
  ["git", "pull request"],
);

const ciMonitor = category(
  "ci_monitor_pipeline",
  "Monitor Pipeline",
  "Monitor continuous-integration pipeline execution.",
  "Activity",
  "Integration Plane",
  [monitorBitbucket, monitorJenkins],
  ["ci", "pipeline", "monitor"],
);

const ciDeploy = category(
  "ci_deploy_ocp",
  "Deploy to OCP",
  "Deploy approved delivery resources to OpenShift.",
  "Boxes",
  "Integration Plane",
  [deployToOcp],
  ["ci", "deploy", "openshift", "ocp"],
);

const backstageCapabilities = category(
  "backstage_capabilities",
  "Backstage",
  "Connect Backstage catalog and developer-portal capabilities.",
  "Library",
  "Integration Plane",
  [backstageIntegration],
  ["backstage", "catalog", "portal"],
);

const resourceCapabilities = category(
  "resource_plane_capabilities",
  "Resource Plane Capabilities",
  "Score-backed infrastructure planning, provisioning, and monitoring capabilities.",
  "Layers",
  "Resource Plane",
  [
    scoreResourceCapability,
    awsPlanDatabase,
    awsApplyDatabase,
    awsMonitorDatabase,
    awsPlanTwoTier,
    awsApplyTwoTier,
    awsMonitorTwoTier,
  ],
  ["score", "resource", "aws", "cloud"],
);

const awsRds = category(
  "aws_rds",
  "AWS-RDS",
  "Configure access for AWS Relational Database Service capabilities.",
  "Database",
  "Resource Plane",
  [awsRdsCredentials],
  ["aws", "rds", "database"],
);

const platformCapabilities = category(
  "platform_capabilities",
  "Platform",
  "Shared Orchestra controls available across every platform workflow.",
  "Boxes",
  "Dev Plane",
  [
    manualTrigger,
    scoreDevCapability,
    monitorPlatformProvisioning,
    policyCheck,
    humanApproval,
    observeWorkflow,
  ],
  ["platform", "trigger", "score", "policy", "approval", "observability"],
);

export const orchestratorCategories: OrchestratorCategoryDefinition[] = [
  platformCapabilities,
  gitInspect,
  gitPlan,
  gitPullRequest,
  ciMonitor,
  ciDeploy,
  backstageCapabilities,
  resourceCapabilities,
  awsRds,
];

export const workflowCatalog: CatalogBranch[] = [
  {
    id: "platform",
    label: "PLATFORM",
    icon: "Boxes",
    flattenCategories: true,
    categories: [platformCapabilities],
  },
  {
    id: "dev-plane",
    label: "DEV PLANE",
    icon: "Code2",
    children: [
      {
        id: "dev-score",
        label: "Score",
        icon: "Gauge",
      },
    ],
  },
  {
    id: "integration-plane",
    label: "INTEGRATION PLANE",
    icon: "Network",
    children: [
      {
        id: "valueai",
        label: "ValueAI",
        icon: "Workflow",
        children: [
          {
            id: "valueai-git",
            label: "Git",
            icon: "GitBranch",
            categories: [gitInspect, gitPlan, gitPullRequest],
          },
          {
            id: "valueai-ci",
            label: "CI",
            icon: "Workflow",
            categories: [ciMonitor, ciDeploy],
          },
          {
            id: "valueai-cd",
            label: "CD",
            icon: "Rocket",
          },
        ],
      },
      {
        id: "backstage",
        label: "Backstage",
        icon: "Library",
        categories: [backstageCapabilities],
      },
    ],
  },
  {
    id: "resource-plane",
    label: "RESOURCE PLANE",
    icon: "Layers",
    children: [
      {
        id: "resource-score",
        label: "Score",
        icon: "Gauge",
        categories: [resourceCapabilities],
      },
    ],
    categories: [awsRds],
  },
  {
    id: "security-plane",
    label: "SECURITY PLANE",
    icon: "ShieldCheck",
  },
  {
    id: "observability-plane",
    label: "OBSERVABILITY PLANE",
    icon: "Activity",
  },
];

let discoveredProviders: ProviderNodeDefinition[] = [];

export function registerDiscoveredProviders(providers: ProviderNodeDefinition[]) {
  discoveredProviders = [...providers];
}

export function findProvider(providerId: string) {
  const discovered = discoveredProviders.find((item) => item.id === providerId);
  if (discovered) return discovered;
  for (const categoryDefinition of orchestratorCategories) {
    const provider = categoryDefinition.providers.find((item) => item.id === providerId);
    if (provider) return provider;
  }
  return undefined;
}

export function findProviderForRuntime(runtime: {
  provider_id?: string;
  executor?: string;
  provider?: string;
  agent?: string;
  action?: string;
}) {
  if (runtime.provider_id) {
    const exact = findProvider(runtime.provider_id);
    if (exact) return exact;
  }
  for (const categoryDefinition of orchestratorCategories) {
    const provider = categoryDefinition.providers.find(
      (item) =>
        item.runtime?.executor === runtime.executor &&
        item.runtime?.provider === runtime.provider &&
        item.runtime?.agent === runtime.agent &&
        item.runtime?.action === runtime.action,
    );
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
