export type AuthMethodId =
  | "token"
  | "oauth2"
  | "api_key"
  | "app_password"
  | "pat"
  | "username_password"
  | "access_secret_key"
  | "iam_role"
  | "kubeconfig"
  | "service_account"
  | "client_credentials"
  | "bearer_token"
  | "api_token"
  | "api_credentials"
  | "github_app";

export type FieldKind = "text" | "secret" | "select";

export type StaticOption = { value: string; label: string };

export type ConfigField = {
  key: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  optional?: boolean;
  /** Static, known-in-advance choices (e.g. AWS region, deployment type) — not
   * fetched from the provider, so this is fine to hardcode. */
  options?: StaticOption[];
  /** If set, this field only renders when the selected auth method is one of these. */
  authMethods?: AuthMethodId[];
};

export type ResourceField = {
  key: string;
  label: string;
  /** Key of the resource field that must be selected first, if any. */
  dependsOn?: string;
};

export type AuthMethodOption = {
  id: AuthMethodId;
  label: string;
};

export type ProviderConfigSchema = {
  providerId: string;
  endpointFields: ConfigField[];
  authMethods: AuthMethodOption[];
  credentialFields: ConfigField[];
  resourceFields: ResourceField[];
};

const AWS_REGIONS: StaticOption[] = [
  "us-east-1",
  "us-east-2",
  "us-west-1",
  "us-west-2",
  "eu-west-1",
  "eu-west-2",
  "eu-central-1",
  "ap-southeast-1",
  "ap-southeast-2",
  "ap-northeast-1",
  "ap-south-1",
  "sa-east-1",
  "ca-central-1",
].map((r) => ({ value: r, label: r }));

function awsSchema(resourceFields: ResourceField[]): Omit<ProviderConfigSchema, "providerId"> {
  return {
    endpointFields: [{ key: "region", label: "AWS Region", kind: "select", options: AWS_REGIONS }],
    authMethods: [
      { id: "access_secret_key", label: "Access Key / Secret Key" },
      { id: "iam_role", label: "IAM Role ARN" },
    ],
    credentialFields: [
      { key: "access_key", label: "Access Key", kind: "text", authMethods: ["access_secret_key"] },
      { key: "secret_key", label: "Secret Key", kind: "secret", authMethods: ["access_secret_key"] },
      { key: "iam_role_arn", label: "IAM Role ARN", kind: "text", authMethods: ["iam_role"] },
    ],
    resourceFields,
  };
}

function kubeLikeSchema(
  endpointLabel: string,
  placeholder: string,
  resourceFields: ResourceField[],
): Omit<ProviderConfigSchema, "providerId"> {
  return {
    endpointFields: [{ key: "api_url", label: endpointLabel, kind: "text", placeholder }],
    authMethods: [
      { id: "token", label: "Token" },
      { id: "kubeconfig", label: "Kubeconfig" },
    ],
    credentialFields: [
      { key: "token", label: "Token", kind: "secret", authMethods: ["token"] },
      { key: "kubeconfig", label: "Kubeconfig", kind: "secret", authMethods: ["kubeconfig"] },
    ],
    resourceFields,
  };
}

const githubLikeAuthMethods: AuthMethodOption[] = [
  { id: "token", label: "Token" },
  { id: "oauth2", label: "OAuth 2.0" },
  { id: "github_app", label: "GitHub App" },
];

const githubLikeCredentialFields: ConfigField[] = [
  { key: "token", label: "Personal Access Token", kind: "secret", authMethods: ["token"] },
  { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
  { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
  { key: "app_id", label: "GitHub App ID", kind: "text", authMethods: ["github_app"] },
  { key: "app_private_key", label: "GitHub App Private Key", kind: "secret", authMethods: ["github_app"] },
];

const azureDevOpsAuthMethods: AuthMethodOption[] = [
  { id: "pat", label: "Personal Access Token" },
  { id: "oauth2", label: "OAuth 2.0" },
];

const azureDevOpsCredentialFields: ConfigField[] = [
  { key: "pat", label: "Personal Access Token", kind: "secret", authMethods: ["pat"] },
  { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
  { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
];

const providerSchemaData: Record<string, Omit<ProviderConfigSchema, "providerId">> = {
  // --- Source Control ---
  github: {
    endpointFields: [{ key: "api_url", label: "API URL", kind: "text", placeholder: "https://api.github.com" }],
    authMethods: githubLikeAuthMethods,
    credentialFields: githubLikeCredentialFields,
    resourceFields: [
      { key: "organization", label: "Organization" },
      { key: "repository", label: "Repository", dependsOn: "organization" },
    ],
  },
  gitlab: {
    endpointFields: [{ key: "gitlab_url", label: "GitLab URL", kind: "text", placeholder: "https://gitlab.com" }],
    authMethods: [
      { id: "token", label: "Access Token" },
      { id: "oauth2", label: "OAuth 2.0" },
    ],
    credentialFields: [
      { key: "access_token", label: "Access Token", kind: "secret", authMethods: ["token"] },
      { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
      { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
    ],
    resourceFields: [
      { key: "group", label: "Group" },
      { key: "project", label: "Project", dependsOn: "group" },
    ],
  },
  bitbucket: {
    endpointFields: [
      { key: "bitbucket_url", label: "Bitbucket URL", kind: "text", placeholder: "https://bitbucket.org" },
      {
        key: "deployment_type",
        label: "Deployment Type",
        kind: "select",
        options: [
          { value: "cloud", label: "Cloud" },
          { value: "data_center", label: "Data Center" },
        ],
      },
    ],
    authMethods: [
      { id: "token", label: "API Token" },
      { id: "app_password", label: "App Password" },
    ],
    credentialFields: [
      { key: "api_token", label: "API Token", kind: "secret", authMethods: ["token"] },
      { key: "app_password", label: "App Password", kind: "secret", authMethods: ["app_password"] },
    ],
    resourceFields: [
      { key: "workspace", label: "Workspace" },
      { key: "repository", label: "Repository", dependsOn: "workspace" },
    ],
  },
  azure_repos: {
    endpointFields: [
      { key: "org_url", label: "Organization URL", kind: "text", placeholder: "https://dev.azure.com/your-org" },
    ],
    authMethods: azureDevOpsAuthMethods,
    credentialFields: azureDevOpsCredentialFields,
    resourceFields: [
      { key: "organization", label: "Organization" },
      { key: "project", label: "Project", dependsOn: "organization" },
      { key: "repository", label: "Repository", dependsOn: "project" },
    ],
  },
  aws_codecommit: awsSchema([{ key: "repository", label: "Repository" }]),

  // --- CI / Build ---
  jenkins: {
    endpointFields: [{ key: "jenkins_url", label: "Jenkins URL", kind: "text", placeholder: "https://jenkins.example.com" }],
    authMethods: [{ id: "username_password", label: "Username & API Token" }],
    credentialFields: [
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "api_token", label: "API Token", kind: "secret", authMethods: ["username_password"] },
    ],
    resourceFields: [{ key: "job", label: "Job / Pipeline" }],
  },
  tekton: kubeLikeSchema("Kubernetes API URL", "https://k8s.example.com/api", [
    { key: "namespace", label: "Namespace" },
    { key: "pipeline", label: "Pipeline", dependsOn: "namespace" },
  ]),
  harness: {
    endpointFields: [{ key: "api_url", label: "Harness API URL", kind: "text", placeholder: "https://app.harness.io" }],
    authMethods: [{ id: "api_key", label: "API Key" }],
    credentialFields: [{ key: "api_key", label: "API Key", kind: "secret", authMethods: ["api_key"] }],
    resourceFields: [
      { key: "account_id", label: "Account ID" },
      { key: "organization_id", label: "Organization ID", dependsOn: "account_id" },
      { key: "project_id", label: "Project ID", dependsOn: "organization_id" },
      { key: "pipeline", label: "Pipeline", dependsOn: "project_id" },
    ],
  },
  bamboo: {
    endpointFields: [{ key: "bamboo_url", label: "Bamboo URL", kind: "text", placeholder: "https://bamboo.example.com" }],
    authMethods: [
      { id: "username_password", label: "Username & Password" },
      { id: "pat", label: "Personal Access Token" },
    ],
    credentialFields: [
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "password", label: "Password", kind: "secret", authMethods: ["username_password"] },
      { key: "pat", label: "Personal Access Token", kind: "secret", authMethods: ["pat"] },
    ],
    resourceFields: [
      { key: "project", label: "Project" },
      { key: "build_plan", label: "Build Plan", dependsOn: "project" },
    ],
  },
  aws_codebuild: awsSchema([{ key: "codebuild_project", label: "CodeBuild Project" }]),
  github_actions: {
    endpointFields: [{ key: "api_url", label: "GitHub API URL", kind: "text", placeholder: "https://api.github.com" }],
    authMethods: githubLikeAuthMethods,
    credentialFields: githubLikeCredentialFields,
    resourceFields: [
      { key: "organization", label: "Organization" },
      { key: "repository", label: "Repository", dependsOn: "organization" },
      { key: "workflow", label: "Workflow", dependsOn: "repository" },
    ],
  },

  // --- CD / Deployment ---
  argocd: {
    endpointFields: [{ key: "argocd_url", label: "Argo CD URL", kind: "text", placeholder: "https://argocd.example.com" }],
    authMethods: [{ id: "api_token", label: "API Token" }],
    credentialFields: [{ key: "api_token", label: "API Token", kind: "secret", authMethods: ["api_token"] }],
    resourceFields: [
      { key: "project", label: "Project" },
      { key: "application", label: "Application", dependsOn: "project" },
    ],
  },
  flux: kubeLikeSchema("Kubernetes API URL", "https://k8s.example.com/api", [
    { key: "namespace", label: "Namespace" },
    { key: "kustomization", label: "Kustomization / HelmRelease", dependsOn: "namespace" },
  ]),

  // --- SAST ---
  sonarqube: {
    endpointFields: [{ key: "sonarqube_url", label: "SonarQube URL", kind: "text", placeholder: "https://sonarqube.example.com" }],
    authMethods: [{ id: "token", label: "Token" }],
    credentialFields: [{ key: "token", label: "Token", kind: "secret", authMethods: ["token"] }],
    resourceFields: [{ key: "project_key", label: "Project Key" }],
  },
  checkmarx: {
    endpointFields: [
      { key: "checkmarx_url", label: "Checkmarx URL", kind: "text", placeholder: "https://checkmarx.example.com" },
      { key: "tenant", label: "Tenant", kind: "text" },
    ],
    authMethods: [{ id: "api_credentials", label: "API Credentials" }],
    credentialFields: [
      { key: "client_id", label: "Client ID", kind: "text", authMethods: ["api_credentials"] },
      { key: "client_secret", label: "Client Secret", kind: "secret", authMethods: ["api_credentials"] },
    ],
    resourceFields: [{ key: "project", label: "Project" }],
  },
  aws_security: awsSchema([{ key: "account_id", label: "AWS Account ID" }]),

  // --- Runtime Security ---
  blackduck: {
    endpointFields: [{ key: "blackduck_url", label: "Black Duck URL", kind: "text", placeholder: "https://blackduck.example.com" }],
    authMethods: [{ id: "api_token", label: "API Token" }],
    credentialFields: [{ key: "api_token", label: "API Token", kind: "secret", authMethods: ["api_token"] }],
    resourceFields: [
      { key: "project", label: "Project" },
      { key: "project_version", label: "Project Version", dependsOn: "project" },
    ],
  },
  falco: {
    endpointFields: [
      { key: "endpoint", label: "Falco / Falcosidekick Endpoint", kind: "text", placeholder: "https://falcosidekick.example.com" },
    ],
    authMethods: [{ id: "token", label: "Token" }],
    credentialFields: [{ key: "token", label: "Token", kind: "secret", authMethods: ["token"], optional: true }],
    resourceFields: [
      { key: "cluster", label: "Cluster" },
      { key: "namespace", label: "Namespace", dependsOn: "cluster" },
    ],
  },

  // --- Image Scan ---
  prisma_cloud: {
    endpointFields: [{ key: "console_url", label: "Prisma Console URL", kind: "text", placeholder: "https://prisma-cloud.example.com" }],
    authMethods: [{ id: "access_secret_key", label: "Access Key / Secret Key" }],
    credentialFields: [
      { key: "access_key", label: "Access Key", kind: "text", authMethods: ["access_secret_key"] },
      { key: "secret_key", label: "Secret Key", kind: "secret", authMethods: ["access_secret_key"] },
    ],
    resourceFields: [
      { key: "account", label: "Account" },
      { key: "registry", label: "Registry", dependsOn: "account" },
    ],
  },
  aws_ecr: awsSchema([
    { key: "registry_id", label: "Registry ID" },
    { key: "repository", label: "Repository", dependsOn: "registry_id" },
  ]),
  trivy: {
    endpointFields: [
      { key: "server_url", label: "Trivy Server URL", kind: "text", placeholder: "https://trivy.example.com" },
      { key: "registry_url", label: "Registry URL", kind: "text" },
    ],
    authMethods: [{ id: "token", label: "Token" }],
    credentialFields: [{ key: "token", label: "Token", kind: "secret", authMethods: ["token"], optional: true }],
    resourceFields: [{ key: "repository", label: "Repository / Image", dependsOn: "registry_url" }],
  },

  // --- Kubernetes ---
  openshift: kubeLikeSchema("OpenShift API URL", "https://api.openshift.example.com:6443", [
    { key: "cluster", label: "Cluster" },
    { key: "namespace", label: "Project / Namespace", dependsOn: "cluster" },
  ]),
  eks: awsSchema([
    { key: "cluster", label: "Cluster" },
    { key: "namespace", label: "Namespace", dependsOn: "cluster" },
  ]),
  aks: {
    endpointFields: [
      { key: "tenant_id", label: "Tenant ID", kind: "text" },
      { key: "subscription_id", label: "Subscription ID", kind: "text" },
    ],
    authMethods: [{ id: "client_credentials", label: "Client Credentials" }],
    credentialFields: [
      { key: "client_id", label: "Client ID", kind: "text", authMethods: ["client_credentials"] },
      { key: "client_secret", label: "Client Secret", kind: "secret", authMethods: ["client_credentials"] },
    ],
    resourceFields: [
      { key: "resource_group", label: "Resource Group" },
      { key: "cluster", label: "Cluster", dependsOn: "resource_group" },
      { key: "namespace", label: "Namespace", dependsOn: "cluster" },
    ],
  },
  gke: {
    endpointFields: [{ key: "project_id", label: "Project ID", kind: "text" }],
    authMethods: [{ id: "service_account", label: "Service Account" }],
    credentialFields: [
      { key: "service_account_json", label: "Service Account JSON", kind: "secret", authMethods: ["service_account"] },
    ],
    resourceFields: [
      { key: "region", label: "Region / Zone" },
      { key: "cluster", label: "Cluster", dependsOn: "region" },
      { key: "namespace", label: "Namespace", dependsOn: "cluster" },
    ],
  },
  rancher: {
    endpointFields: [{ key: "rancher_url", label: "Rancher URL", kind: "text", placeholder: "https://rancher.example.com" }],
    authMethods: [{ id: "access_secret_key", label: "Access Key / Secret Key" }],
    credentialFields: [
      { key: "access_key", label: "Access Key", kind: "text", authMethods: ["access_secret_key"] },
      { key: "secret_key", label: "Secret Key", kind: "secret", authMethods: ["access_secret_key"] },
    ],
    resourceFields: [
      { key: "cluster", label: "Cluster" },
      { key: "project_namespace", label: "Project / Namespace", dependsOn: "cluster" },
    ],
  },

  // --- Artifactory ---
  jfrog: {
    endpointFields: [{ key: "jfrog_url", label: "JFrog URL", kind: "text", placeholder: "https://yourco.jfrog.io" }],
    authMethods: [{ id: "token", label: "Access Token" }],
    credentialFields: [{ key: "access_token", label: "Access Token", kind: "secret", authMethods: ["token"] }],
    resourceFields: [{ key: "repository", label: "Repository" }],
  },
  nexus: {
    endpointFields: [{ key: "nexus_url", label: "Nexus URL", kind: "text", placeholder: "https://nexus.example.com" }],
    authMethods: [
      { id: "username_password", label: "Username & Password" },
      { id: "token", label: "Token" },
    ],
    credentialFields: [
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "password", label: "Password", kind: "secret", authMethods: ["username_password"] },
      { key: "token", label: "Token", kind: "secret", authMethods: ["token"] },
    ],
    resourceFields: [{ key: "repository", label: "Repository" }],
  },
  azure_artifacts: {
    endpointFields: [
      { key: "org_url", label: "Organization URL", kind: "text", placeholder: "https://dev.azure.com/your-org" },
    ],
    authMethods: azureDevOpsAuthMethods,
    credentialFields: azureDevOpsCredentialFields,
    resourceFields: [
      { key: "project", label: "Project" },
      { key: "feed", label: "Feed", dependsOn: "project" },
    ],
  },
  aws_codeartifact: awsSchema([
    { key: "domain", label: "Domain" },
    { key: "repository", label: "Repository", dependsOn: "domain" },
  ]),

  // --- Project Management ---
  jira: {
    endpointFields: [{ key: "jira_url", label: "Jira URL", kind: "text", placeholder: "https://yourco.atlassian.net" }],
    authMethods: [
      { id: "token", label: "API Token" },
      { id: "oauth2", label: "OAuth 2.0" },
    ],
    credentialFields: [
      { key: "email", label: "Email / Username", kind: "text", authMethods: ["token"] },
      { key: "api_token", label: "API Token", kind: "secret", authMethods: ["token"] },
      { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
      { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
    ],
    resourceFields: [{ key: "project", label: "Project" }],
  },
  azure_boards: {
    endpointFields: [
      { key: "org_url", label: "Organization URL", kind: "text", placeholder: "https://dev.azure.com/your-org" },
    ],
    authMethods: azureDevOpsAuthMethods,
    credentialFields: azureDevOpsCredentialFields,
    resourceFields: [
      { key: "organization", label: "Organization" },
      { key: "project", label: "Project", dependsOn: "organization" },
    ],
  },

  // --- ITSM ---
  servicenow: {
    endpointFields: [{ key: "instance_url", label: "Instance URL", kind: "text", placeholder: "https://yourco.service-now.com" }],
    authMethods: [
      { id: "oauth2", label: "OAuth 2.0" },
      { id: "username_password", label: "Username & Password" },
    ],
    credentialFields: [
      { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
      { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "password", label: "Password", kind: "secret", authMethods: ["username_password"] },
    ],
    resourceFields: [{ key: "assignment_group", label: "Assignment Group" }],
  },
  jira_service_management: {
    endpointFields: [{ key: "jira_url", label: "Jira URL", kind: "text", placeholder: "https://yourco.atlassian.net" }],
    authMethods: [
      { id: "token", label: "API Token" },
      { id: "oauth2", label: "OAuth 2.0" },
    ],
    credentialFields: [
      { key: "email", label: "Email", kind: "text", authMethods: ["token"] },
      { key: "api_token", label: "API Token", kind: "secret", authMethods: ["token"] },
      { key: "oauth_client_id", label: "OAuth Client ID", kind: "text", authMethods: ["oauth2"] },
      { key: "oauth_client_secret", label: "OAuth Client Secret", kind: "secret", authMethods: ["oauth2"] },
    ],
    resourceFields: [{ key: "service_project", label: "Service Project" }],
  },

  // --- Developer Productivity ---
  copilot: {
    endpointFields: [{ key: "api_url", label: "GitHub API URL", kind: "text", placeholder: "https://api.github.com" }],
    authMethods: [
      { id: "token", label: "Token" },
      { id: "github_app", label: "GitHub App" },
    ],
    credentialFields: [
      { key: "token", label: "Token", kind: "secret", authMethods: ["token"] },
      { key: "app_id", label: "GitHub App ID", kind: "text", authMethods: ["github_app"] },
      { key: "app_private_key", label: "GitHub App Private Key", kind: "secret", authMethods: ["github_app"] },
    ],
    resourceFields: [{ key: "organization", label: "Organization" }],
  },
  cursor: {
    endpointFields: [{ key: "api_endpoint", label: "API Endpoint", kind: "text", placeholder: "https://api.cursor.sh" }],
    authMethods: [{ id: "api_key", label: "API Key" }],
    credentialFields: [{ key: "api_key", label: "API Key", kind: "secret", authMethods: ["api_key"] }],
    resourceFields: [{ key: "workspace", label: "Workspace / Organization" }],
  },
  codex: {
    endpointFields: [{ key: "api_base_url", label: "API Base URL", kind: "text", placeholder: "https://api.openai.com/v1" }],
    authMethods: [{ id: "api_key", label: "API Key" }],
    credentialFields: [{ key: "api_key", label: "API Key", kind: "secret", authMethods: ["api_key"] }],
    resourceFields: [{ key: "org_project_id", label: "Organization / Project ID" }],
  },

  // --- Monitoring ---
  grafana: {
    endpointFields: [{ key: "grafana_url", label: "Grafana URL", kind: "text", placeholder: "https://grafana.example.com" }],
    authMethods: [{ id: "token", label: "Service Account / API Token" }],
    credentialFields: [
      { key: "token", label: "Service Account / API Token", kind: "secret", authMethods: ["token"] },
    ],
    resourceFields: [{ key: "organization", label: "Organization" }],
  },
  prometheus: {
    endpointFields: [{ key: "prometheus_url", label: "Prometheus URL", kind: "text", placeholder: "https://prometheus.example.com" }],
    authMethods: [
      { id: "username_password", label: "Username & Password" },
      { id: "bearer_token", label: "Bearer Token" },
    ],
    credentialFields: [
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "password", label: "Password", kind: "secret", authMethods: ["username_password"] },
      { key: "bearer_token", label: "Bearer Token", kind: "secret", authMethods: ["bearer_token"] },
    ],
    resourceFields: [],
  },
  datadog: {
    endpointFields: [{ key: "site_url", label: "Datadog Site / API URL", kind: "text", placeholder: "https://api.datadoghq.com" }],
    authMethods: [{ id: "api_key", label: "API Key + Application Key" }],
    credentialFields: [
      { key: "api_key", label: "API Key", kind: "secret", authMethods: ["api_key"] },
      { key: "app_key", label: "Application Key", kind: "secret", authMethods: ["api_key"] },
    ],
    resourceFields: [],
  },
  elk: {
    endpointFields: [
      { key: "elasticsearch_url", label: "Elasticsearch URL", kind: "text", placeholder: "https://elasticsearch.example.com" },
      { key: "kibana_url", label: "Kibana URL", kind: "text", placeholder: "https://kibana.example.com" },
    ],
    authMethods: [
      { id: "api_key", label: "API Key" },
      { id: "username_password", label: "Username & Password" },
    ],
    credentialFields: [
      { key: "api_key", label: "API Key", kind: "secret", authMethods: ["api_key"] },
      { key: "username", label: "Username", kind: "text", authMethods: ["username_password"] },
      { key: "password", label: "Password", kind: "secret", authMethods: ["username_password"] },
    ],
    resourceFields: [{ key: "index", label: "Index / Data Stream" }],
  },
};

export const providerConfigSchemas: Record<string, ProviderConfigSchema> = Object.fromEntries(
  Object.entries(providerSchemaData).map(([providerId, schema]) => [
    providerId,
    { providerId, ...schema },
  ]),
);
