/**
 * Orchestra presentation dataset.
 * Front-end only fixtures modelled on the Orchestra domain model
 * (Organization → Project → Application → Environment → Resource).
 */

export type Health = "healthy" | "degraded" | "failed" | "provisioning";
export type RunStatus = "succeeded" | "running" | "failed" | "awaiting_approval" | "queued";

export type Application = {
  id: string;
  name: string;
  project: string;
  runtime: string;
  owner: string;
  description: string;
  repo: string;
  health: Health;
  version: string;
  environments: Environment[];
  monthlyCost: number;
  drift: number;
  policyPass: number;
  policyTotal: number;
};

export type Environment = {
  id: string;
  type: "dev" | "staging" | "prod";
  region: string;
  account: string;
  health: Health;
  resources: number;
  cost: number;
  lastDeploy: string;
};

export type Resource = {
  id: string;
  name: string;
  type: string;
  class: string;
  env: string;
  desired: string;
  actual: string;
  drift: boolean;
  cost: number;
};

export type WorkflowRun = {
  id: string;
  workflow: string;
  app: string;
  env: string;
  status: RunStatus;
  trigger: string;
  actor: string;
  started: string;
  duration: string;
  steps: { name: string; status: RunStatus; duration: string }[];
};

export type Approval = {
  id: string;
  app: string;
  env: string;
  runId: string;
  requestor: string;
  summary: string;
  costDelta: number;
  risk: "low" | "medium" | "high";
  requested: string;
  changes: { action: "create" | "update" | "destroy"; resource: string }[];
};

export const organization = {
  name: "Valuemomentum",
  slug: "valuemomentum",
  plan: "Enterprise",
  cloudAccounts: 6,
  regions: ["ap-southeast-1", "us-east-1", "eu-west-1"],
};

const configuredUserName = import.meta.env["VITE_USER_NAME"] as string | undefined;
const configuredUserRole = import.meta.env["VITE_USER_ROLE"] as string | undefined;

export const currentUser = {
  name: configuredUserName?.trim() || "Ameer",
  role: configuredUserRole?.trim() || "Platform Engineer",
  get initials() {
    return this.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  },
};

export const applications: Application[] = [
  {
    id: "payments-api",
    name: "payments-api",
    project: "Core Banking",
    runtime: "Node.js 22",
    owner: "platform-payments",
    description: "Card and wallet payment processing API served from EKS behind an internal ALB.",
    repo: "github.com/valuemomentum/payments-api",
    health: "healthy",
    version: "v1.2.3",
    monthlyCost: 4820,
    drift: 0,
    policyPass: 18,
    policyTotal: 18,
    environments: [
      {
        id: "payments-prod",
        type: "prod",
        region: "ap-southeast-1",
        account: "vm-prod-01",
        health: "healthy",
        resources: 14,
        cost: 3410,
        lastDeploy: "2h ago",
      },
      {
        id: "payments-staging",
        type: "staging",
        region: "ap-southeast-1",
        account: "vm-nonprod",
        health: "healthy",
        resources: 11,
        cost: 940,
        lastDeploy: "5h ago",
      },
      {
        id: "payments-dev",
        type: "dev",
        region: "ap-southeast-1",
        account: "vm-nonprod",
        health: "degraded",
        resources: 9,
        cost: 470,
        lastDeploy: "18m ago",
      },
    ],
  },
  {
    id: "claims-intake",
    name: "claims-intake",
    project: "Insurance Suite",
    runtime: "Python 3.12",
    owner: "team-claims",
    description: "Serverless claims intake pipeline with document OCR and event fan-out.",
    repo: "gitlab.com/valuemomentum/claims-intake",
    health: "degraded",
    version: "v0.9.14",
    monthlyCost: 2140,
    drift: 2,
    policyPass: 15,
    policyTotal: 17,
    environments: [
      {
        id: "claims-prod",
        type: "prod",
        region: "us-east-1",
        account: "vm-prod-02",
        health: "degraded",
        resources: 12,
        cost: 1480,
        lastDeploy: "1d ago",
      },
      {
        id: "claims-dev",
        type: "dev",
        region: "us-east-1",
        account: "vm-nonprod",
        health: "healthy",
        resources: 8,
        cost: 660,
        lastDeploy: "3h ago",
      },
    ],
  },
  {
    id: "policy-graph",
    name: "policy-graph",
    project: "Data Platform",
    runtime: "Go 1.23",
    owner: "team-data",
    description: "Graph service resolving policy and customer relationships for underwriting.",
    repo: "github.com/valuemomentum/policy-graph",
    health: "provisioning",
    version: "v2.0.0-rc1",
    monthlyCost: 3390,
    drift: 1,
    policyPass: 16,
    policyTotal: 18,
    environments: [
      {
        id: "graph-staging",
        type: "staging",
        region: "eu-west-1",
        account: "vm-nonprod",
        health: "provisioning",
        resources: 10,
        cost: 1120,
        lastDeploy: "running",
      },
      {
        id: "graph-dev",
        type: "dev",
        region: "eu-west-1",
        account: "vm-nonprod",
        health: "healthy",
        resources: 7,
        cost: 520,
        lastDeploy: "2d ago",
      },
    ],
  },
  {
    id: "quote-engine",
    name: "quote-engine",
    project: "Insurance Suite",
    runtime: "Java 21",
    owner: "team-quotes",
    description: "Rating and quote generation service with Redis pricing cache.",
    repo: "github.com/valuemomentum/quote-engine",
    health: "healthy",
    version: "v3.4.1",
    monthlyCost: 5610,
    drift: 0,
    policyPass: 20,
    policyTotal: 20,
    environments: [
      {
        id: "quote-prod",
        type: "prod",
        region: "ap-southeast-1",
        account: "vm-prod-01",
        health: "healthy",
        resources: 16,
        cost: 4210,
        lastDeploy: "6h ago",
      },
      {
        id: "quote-dev",
        type: "dev",
        region: "ap-southeast-1",
        account: "vm-nonprod",
        health: "healthy",
        resources: 9,
        cost: 640,
        lastDeploy: "1d ago",
      },
    ],
  },
];

export const resources: Resource[] = [
  {
    id: "res-01",
    name: "payments-vpc",
    type: "aws.vpc",
    class: "production",
    env: "prod",
    desired: "10.40.0.0/16",
    actual: "10.40.0.0/16",
    drift: false,
    cost: 0,
  },
  {
    id: "res-02",
    name: "payments-eks",
    type: "aws.eks",
    class: "production",
    env: "prod",
    desired: "1.31 / 6 nodes",
    actual: "1.31 / 6 nodes",
    drift: false,
    cost: 1180,
  },
  {
    id: "res-03",
    name: "payments-postgres",
    type: "aws.rds",
    class: "production",
    env: "prod",
    desired: "db.r6g.large",
    actual: "db.r6g.large",
    drift: false,
    cost: 940,
  },
  {
    id: "res-04",
    name: "payments-redis",
    type: "aws.elasticache",
    class: "production",
    env: "prod",
    desired: "cache.r7g.large",
    actual: "cache.r7g.large",
    drift: false,
    cost: 420,
  },
  {
    id: "res-05",
    name: "payments-artifacts",
    type: "aws.s3",
    class: "production",
    env: "prod",
    desired: "versioned + KMS",
    actual: "versioned + KMS",
    drift: false,
    cost: 86,
  },
  {
    id: "res-06",
    name: "payments-alb",
    type: "aws.alb",
    class: "internal",
    env: "prod",
    desired: "internal",
    actual: "internal",
    drift: false,
    cost: 118,
  },
  {
    id: "res-07",
    name: "payments-secrets",
    type: "aws.secretsmanager",
    class: "production",
    env: "prod",
    desired: "8 secrets",
    actual: "8 secrets",
    drift: false,
    cost: 12,
  },
  {
    id: "res-08",
    name: "payments-dev-rds",
    type: "aws.rds",
    class: "development",
    env: "dev",
    desired: "db.t4g.medium",
    actual: "db.t4g.large",
    drift: true,
    cost: 210,
  },
  {
    id: "res-09",
    name: "payments-kms",
    type: "aws.kms",
    class: "production",
    env: "prod",
    desired: "rotation 365d",
    actual: "rotation 365d",
    drift: false,
    cost: 4,
  },
  {
    id: "res-10",
    name: "payments-logs",
    type: "aws.cloudwatch",
    class: "production",
    env: "prod",
    desired: "retention 90d",
    actual: "retention 30d",
    drift: true,
    cost: 64,
  },
];

export const workflowRuns: WorkflowRun[] = [
  {
    id: "wf-run-4821",
    workflow: "payments-deploy",
    app: "payments-api",
    env: "prod",
    status: "awaiting_approval",
    trigger: "git.push on main",
    actor: "arjun.mehta",
    started: "12m ago",
    duration: "04:12",
    steps: [
      { name: "git.detect_change", status: "succeeded", duration: "0:03" },
      { name: "ci.build_image", status: "succeeded", duration: "2:11" },
      { name: "security.checkov", status: "succeeded", duration: "0:24" },
      { name: "policy.opa", status: "succeeded", duration: "0:08" },
      { name: "terraform.plan", status: "succeeded", duration: "1:26" },
      { name: "approval.request", status: "awaiting_approval", duration: "—" },
      { name: "terraform.apply", status: "queued", duration: "—" },
    ],
  },
  {
    id: "wf-run-4820",
    workflow: "graph-provision",
    app: "policy-graph",
    env: "staging",
    status: "running",
    trigger: "manual",
    actor: "sara.khan",
    started: "6m ago",
    duration: "06:44",
    steps: [
      { name: "application.validate", status: "succeeded", duration: "0:05" },
      { name: "ai.architecture", status: "succeeded", duration: "0:38" },
      { name: "terraform.generate", status: "succeeded", duration: "0:21" },
      { name: "terraform.plan", status: "succeeded", duration: "1:52" },
      { name: "terraform.apply", status: "running", duration: "3:48" },
      { name: "observability.configure", status: "queued", duration: "—" },
    ],
  },
  {
    id: "wf-run-4819",
    workflow: "claims-deploy",
    app: "claims-intake",
    env: "prod",
    status: "failed",
    trigger: "git.push on main",
    actor: "ci-bot",
    started: "1h ago",
    duration: "03:07",
    steps: [
      { name: "git.detect_change", status: "succeeded", duration: "0:02" },
      { name: "ci.test", status: "succeeded", duration: "1:14" },
      { name: "terraform.plan", status: "succeeded", duration: "1:02" },
      { name: "policy.opa", status: "failed", duration: "0:09" },
    ],
  },
  {
    id: "wf-run-4818",
    workflow: "quote-deploy",
    app: "quote-engine",
    env: "prod",
    status: "succeeded",
    trigger: "git.push on main",
    actor: "ci-bot",
    started: "6h ago",
    duration: "09:31",
    steps: [
      { name: "ci.build_image", status: "succeeded", duration: "3:02" },
      { name: "terraform.plan", status: "succeeded", duration: "1:41" },
      { name: "approval.request", status: "succeeded", duration: "2:10" },
      { name: "terraform.apply", status: "succeeded", duration: "2:22" },
      { name: "git.create_release", status: "succeeded", duration: "0:06" },
    ],
  },
  {
    id: "wf-run-4817",
    workflow: "gitops-sync",
    app: "payments-api",
    env: "staging",
    status: "succeeded",
    trigger: "schedule: 0 */6 * * *",
    actor: "system",
    started: "8h ago",
    duration: "02:18",
    steps: [
      { name: "git.sync_module", status: "succeeded", duration: "0:14" },
      { name: "terraform.plan", status: "succeeded", duration: "1:33" },
      { name: "terraform.apply", status: "succeeded", duration: "0:31" },
    ],
  },
];

export const approvals: Approval[] = [
  {
    id: "apr-1042",
    app: "payments-api",
    env: "prod",
    runId: "wf-run-4821",
    requestor: "arjun.mehta",
    summary: "Roll out payments-api v1.2.3 and resize PostgreSQL to db.r6g.large",
    costDelta: 180,
    risk: "medium",
    requested: "12m ago",
    changes: [
      { action: "update", resource: "aws.rds payments-postgres" },
      { action: "update", resource: "aws.eks payments-eks (nodegroup app)" },
      { action: "create", resource: "aws.cloudwatch alarm payments-p99" },
    ],
  },
  {
    id: "apr-1041",
    app: "policy-graph",
    env: "staging",
    runId: "wf-run-4820",
    requestor: "sara.khan",
    summary: "Provision Neptune-backed graph tier with private subnets",
    costDelta: 640,
    risk: "high",
    requested: "34m ago",
    changes: [
      { action: "create", resource: "aws.vpc graph-vpc" },
      { action: "create", resource: "aws.neptune graph-cluster" },
      { action: "create", resource: "aws.kms graph-key" },
      { action: "destroy", resource: "aws.rds graph-legacy-pg" },
    ],
  },
  {
    id: "apr-1040",
    app: "quote-engine",
    env: "prod",
    runId: "wf-run-4816",
    requestor: "ci-bot",
    summary: "Increase Redis pricing cache to cache.r7g.xlarge",
    costDelta: 290,
    risk: "low",
    requested: "2h ago",
    changes: [{ action: "update", resource: "aws.elasticache quote-redis" }],
  },
];

export const nodePalette: {
  group: string;
  icon: string;
  nodes: { type: string; label: string }[];
}[] = [
  {
    group: "Triggers",
    icon: "zap",
    nodes: [
      { type: "trigger.manual", label: "Manual" },
      { type: "trigger.webhook", label: "Webhook" },
      { type: "trigger.schedule", label: "Schedule" },
      { type: "git.detect_change", label: "Git change" },
    ],
  },
  {
    group: "AI",
    icon: "sparkle",
    nodes: [
      { type: "ai.analyze", label: "Analyze repo" },
      { type: "ai.architecture", label: "Generate architecture" },
      { type: "ai.explain_plan", label: "Explain plan" },
    ],
  },
  {
    group: "Terraform",
    icon: "layers",
    nodes: [
      { type: "terraform.generate", label: "Generate config" },
      { type: "terraform.plan", label: "Plan" },
      { type: "terraform.apply", label: "Apply" },
      { type: "terraform.destroy", label: "Destroy" },
    ],
  },
  {
    group: "Security",
    icon: "shield",
    nodes: [
      { type: "security.checkov", label: "Checkov scan" },
      { type: "policy.opa", label: "OPA policy" },
      { type: "cost.estimate", label: "Cost estimate" },
    ],
  },
  {
    group: "Git",
    icon: "git",
    nodes: [
      { type: "git.create_release", label: "Create release" },
      { type: "git.create_pr", label: "Create PR" },
      { type: "git.sync_module", label: "Sync module" },
      { type: "git.rollback", label: "Rollback" },
    ],
  },
  {
    group: "Integrations",
    icon: "plug",
    nodes: [
      { type: "approval.request", label: "Human approval" },
      { type: "slack.notify", label: "Slack notify" },
      { type: "jira.create_issue", label: "Jira issue" },
      { type: "observability.configure", label: "Observability" },
    ],
  },
];

export type CanvasNode = {
  id: string;
  type: string;
  label: string;
  group: string;
  x: number;
  y: number;
  status: RunStatus;
  inputs: string[];
  outputs: string[];
  retry: number;
};

export const canvasNodes: CanvasNode[] = [
  {
    id: "n1",
    type: "git.detect_change",
    label: "Git Push",
    group: "Triggers",
    x: 40,
    y: 30,
    status: "succeeded",
    inputs: ["repo", "branch"],
    outputs: ["commit_sha", "files"],
    retry: 0,
  },
  {
    id: "n2",
    type: "ci.build_image",
    label: "CI Build",
    group: "Integrations",
    x: 40,
    y: 150,
    status: "succeeded",
    inputs: ["commit_sha"],
    outputs: ["image"],
    retry: 2,
  },
  {
    id: "n3",
    type: "security.checkov",
    label: "Security Scan",
    group: "Security",
    x: 40,
    y: 270,
    status: "succeeded",
    inputs: ["config"],
    outputs: ["findings"],
    retry: 1,
  },
  {
    id: "n4",
    type: "terraform.plan",
    label: "Terraform Plan",
    group: "Terraform",
    x: 40,
    y: 390,
    status: "succeeded",
    inputs: ["module_ref", "vars"],
    outputs: ["plan_json", "cost"],
    retry: 1,
  },
  {
    id: "n5",
    type: "approval.request",
    label: "Approval",
    group: "Integrations",
    x: 300,
    y: 390,
    status: "awaiting_approval",
    inputs: ["plan_json"],
    outputs: ["decision"],
    retry: 0,
  },
  {
    id: "n6",
    type: "terraform.apply",
    label: "Terraform Apply",
    group: "Terraform",
    x: 300,
    y: 270,
    status: "queued",
    inputs: ["plan_json"],
    outputs: ["state_snapshot"],
    retry: 0,
  },
  {
    id: "n7",
    type: "observability.configure",
    label: "Observability",
    group: "Integrations",
    x: 300,
    y: 150,
    status: "queued",
    inputs: ["resources"],
    outputs: ["dashboards"],
    retry: 0,
  },
  {
    id: "n8",
    type: "git.create_release",
    label: "Create Release",
    group: "Git",
    x: 300,
    y: 30,
    status: "queued",
    inputs: ["commit_sha"],
    outputs: ["tag"],
    retry: 0,
  },
];

export const canvasEdges: [string, string][] = [
  ["n1", "n2"],
  ["n2", "n3"],
  ["n3", "n4"],
  ["n4", "n5"],
  ["n5", "n6"],
  ["n6", "n7"],
  ["n7", "n8"],
];

export const workflowTemplates = [
  {
    id: "tpl-microservice",
    name: "AWS Microservice",
    description:
      "Node.js/Python service on EKS with database, cache and observability wired end to end.",
    nodes: 12,
    category: "Application",
    runs: 148,
  },
  {
    id: "tpl-eks",
    name: "EKS Cluster Setup",
    description: "VPC, EKS control plane, managed node groups, IRSA and core add-ons.",
    nodes: 9,
    category: "Platform",
    runs: 41,
  },
  {
    id: "tpl-db",
    name: "Database Provision",
    description: "Encrypted RDS with KMS, security groups, backups and Secrets Manager rotation.",
    nodes: 8,
    category: "Data",
    runs: 96,
  },
  {
    id: "tpl-gitops",
    name: "GitOps Sync",
    description: "Sync Terraform modules from Git tags, plan, approve and apply on drift.",
    nodes: 6,
    category: "Platform",
    runs: 212,
  },
  {
    id: "tpl-serverless",
    name: "Serverless API",
    description: "API Gateway, Lambda, DynamoDB with canary deploy and smoke tests.",
    nodes: 10,
    category: "Application",
    runs: 63,
  },
];

export const catalogResourceTypes = [
  {
    type: "aws.vpc",
    classes: ["development", "production"],
    owner: "platform",
    description: "Multi-AZ VPC with private/public subnets and flow logs.",
  },
  {
    type: "aws.eks",
    classes: ["development", "production"],
    owner: "platform",
    description: "Managed Kubernetes with IRSA, add-ons and autoscaling.",
  },
  {
    type: "aws.rds",
    classes: ["development", "production"],
    owner: "data",
    description: "PostgreSQL/MySQL with KMS encryption and PITR backups.",
  },
  {
    type: "aws.elasticache",
    classes: ["development", "production"],
    owner: "data",
    description: "Redis cluster with encryption in transit and at rest.",
  },
  {
    type: "aws.s3",
    classes: ["standard", "regulated"],
    owner: "platform",
    description: "Versioned bucket, KMS SSE, public access blocked.",
  },
  {
    type: "aws.alb",
    classes: ["internal", "external"],
    owner: "network",
    description: "Application load balancer with WAF and TLS 1.2+.",
  },
  {
    type: "aws.iam",
    classes: ["least-privilege"],
    owner: "security",
    description: "Scoped roles and policies generated from workload intent.",
  },
  {
    type: "aws.kms",
    classes: ["standard"],
    owner: "security",
    description: "Customer-managed keys with annual rotation.",
  },
  {
    type: "aws.secretsmanager",
    classes: ["standard"],
    owner: "security",
    description: "Secrets with rotation lambdas and audit trail.",
  },
  {
    type: "aws.cloudwatch",
    classes: ["standard"],
    owner: "sre",
    description: "Log groups, metric filters, alarms and dashboards.",
  },
];

export const terraformModules = [
  {
    name: "aws-vpc",
    version: "v4.2.1",
    source: "github.com/valuemomentum/tf-modules//aws-vpc",
    verified: true,
    usedBy: 12,
  },
  {
    name: "aws-eks",
    version: "v6.0.3",
    source: "github.com/valuemomentum/tf-modules//aws-eks",
    verified: true,
    usedBy: 8,
  },
  {
    name: "aws-rds",
    version: "v3.7.0",
    source: "github.com/valuemomentum/tf-modules//aws-rds",
    verified: true,
    usedBy: 15,
  },
  {
    name: "aws-elasticache",
    version: "v2.4.2",
    source: "github.com/valuemomentum/tf-modules//aws-elasticache",
    verified: true,
    usedBy: 6,
  },
  {
    name: "aws-alb",
    version: "v1.9.4",
    source: "github.com/valuemomentum/tf-modules//aws-alb",
    verified: false,
    usedBy: 9,
  },
  {
    name: "aws-observability",
    version: "v1.2.0",
    source: "github.com/valuemomentum/tf-modules//aws-observability",
    verified: true,
    usedBy: 14,
  },
];

export const releases = [
  {
    version: "v1.2.3",
    app: "payments-api",
    env: "production",
    commit: "a1b2c3d",
    branch: "main",
    status: "deployed",
    when: "2h ago",
    author: "arjun.mehta",
  },
  {
    version: "v1.2.2",
    app: "payments-api",
    env: "production",
    commit: "9f8e7d6",
    branch: "main",
    status: "superseded",
    when: "3d ago",
    author: "arjun.mehta",
  },
  {
    version: "v3.4.1",
    app: "quote-engine",
    env: "production",
    commit: "44ab19c",
    branch: "main",
    status: "deployed",
    when: "6h ago",
    author: "ci-bot",
  },
  {
    version: "v0.9.14",
    app: "claims-intake",
    env: "production",
    commit: "77cc201",
    branch: "main",
    status: "rolled_back",
    when: "1d ago",
    author: "nina.roy",
  },
  {
    version: "v2.0.0-rc1",
    app: "policy-graph",
    env: "staging",
    commit: "b0d5e91",
    branch: "release/2.0",
    status: "deploying",
    when: "6m ago",
    author: "sara.khan",
  },
];

export const pullRequests = [
  {
    id: 218,
    title: "infra: resize payments postgres to r6g.large",
    repo: "payments-api",
    author: "orchestra-bot",
    state: "open",
    checks: "passing",
  },
  {
    id: 217,
    title: "feat: add idempotency keys to charge endpoint",
    repo: "payments-api",
    author: "arjun.mehta",
    state: "open",
    checks: "running",
  },
  {
    id: 96,
    title: "infra: pin aws-eks module to v6.0.3",
    repo: "policy-graph",
    author: "orchestra-bot",
    state: "merged",
    checks: "passing",
  },
];

export const policyResults = [
  {
    name: "encryption-at-rest-required",
    severity: "high",
    status: "pass",
    engine: "OPA",
    target: "aws.rds payments-postgres",
  },
  {
    name: "no-public-s3-buckets",
    severity: "critical",
    status: "pass",
    engine: "Checkov",
    target: "aws.s3 payments-artifacts",
  },
  {
    name: "prod-requires-approval",
    severity: "medium",
    status: "pass",
    engine: "OPA",
    target: "workflow payments-deploy",
  },
  {
    name: "instance-class-allowlist",
    severity: "medium",
    status: "warn",
    engine: "OPA",
    target: "aws.rds payments-dev-rds",
  },
  {
    name: "log-retention-min-90d",
    severity: "low",
    status: "fail",
    engine: "OPA",
    target: "aws.cloudwatch payments-logs",
  },
  {
    name: "imdsv2-required",
    severity: "high",
    status: "pass",
    engine: "Checkov",
    target: "aws.eks payments-eks",
  },
];

export const auditEvents = [
  {
    actor: "arjun.mehta",
    action: "workflow.run.trigger",
    resource: "payments-deploy",
    when: "12m ago",
    meta: "trigger=git.push commit=a1b2c3d",
  },
  {
    actor: "system",
    action: "policy.evaluate",
    resource: "wf-run-4821",
    when: "10m ago",
    meta: "18/18 policies passed",
  },
  {
    actor: "sara.khan",
    action: "terraform.apply",
    resource: "graph-staging",
    when: "6m ago",
    meta: "resources=+7 ~1 -1",
  },
  {
    actor: "nina.roy",
    action: "release.rollback",
    resource: "claims-intake v0.9.13",
    when: "1d ago",
    meta: "reason=elevated 5xx",
  },
  {
    actor: "orchestra-bot",
    action: "git.create_release",
    resource: "quote-engine v3.4.1",
    when: "6h ago",
    meta: "tag pushed to main",
  },
  {
    actor: "priya.nair",
    action: "rbac.role.grant",
    resource: "team-claims",
    when: "2d ago",
    meta: "role=environment.approver env=prod",
  },
];

export const metricSeries = [
  { t: "00:00", latency: 128, errors: 0.2, cost: 148, requests: 3200 },
  { t: "04:00", latency: 134, errors: 0.3, cost: 152, requests: 2900 },
  { t: "08:00", latency: 176, errors: 0.6, cost: 168, requests: 5400 },
  { t: "12:00", latency: 194, errors: 0.9, cost: 181, requests: 6800 },
  { t: "16:00", latency: 168, errors: 0.4, cost: 176, requests: 6100 },
  { t: "20:00", latency: 142, errors: 0.2, cost: 161, requests: 4300 },
];

export const costByService = [
  { name: "EKS", value: 4120 },
  { name: "RDS", value: 3260 },
  { name: "ElastiCache", value: 1480 },
  { name: "ALB", value: 620 },
  { name: "S3 + Logs", value: 410 },
];

export const alerts = [
  {
    severity: "critical",
    title: "claims-intake 5xx above 2% for 10m",
    app: "claims-intake",
    when: "24m ago",
  },
  {
    severity: "warning",
    title: "payments-dev RDS drift detected",
    app: "payments-api",
    when: "1h ago",
  },
  {
    severity: "warning",
    title: "CloudWatch retention below policy (30d < 90d)",
    app: "payments-api",
    when: "3h ago",
  },
  {
    severity: "info",
    title: "policy-graph staging apply in progress",
    app: "policy-graph",
    when: "6m ago",
  },
];

export const findApplication = (id: string) => applications.find((a) => a.id === id);

export const healthLabel: Record<Health, string> = {
  healthy: "Healthy",
  degraded: "Degraded",
  failed: "Failed",
  provisioning: "Provisioning",
};

export const statusLabel: Record<RunStatus, string> = {
  succeeded: "Succeeded",
  running: "Running",
  failed: "Failed",
  awaiting_approval: "Awaiting approval",
  queued: "Queued",
};
