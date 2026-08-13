import { FaAws, FaCloud, FaCode, FaMicrosoft, FaShieldHalved } from "react-icons/fa6";
import {
  SiArgo,
  SiBamboo,
  SiBitbucket,
  SiCheckmarx,
  SiCursor,
  SiDatadog,
  SiElastic,
  SiFalco,
  SiFlux,
  SiGithub,
  SiGithubactions,
  SiGithubcopilot,
  SiGitlab,
  SiGooglecloud,
  SiGrafana,
  SiJenkins,
  SiJfrog,
  SiJira,
  SiKubernetes,
  SiPrisma,
  SiPrometheus,
  SiRancher,
  SiRedhatopenshift,
  SiSonarqubeserver,
  SiSonatype,
  SiTekton,
  SiTrivy,
} from "react-icons/si";
import type { IconType } from "react-icons";

import { WorkflowIcon } from "./workflow-icons";

const providerIcons: Record<string, IconType> = {
  argocd: SiArgo,
  aws: FaAws,
  azure: FaMicrosoft,
  bamboo: SiBamboo,
  bitbucket: SiBitbucket,
  checkmarx: SiCheckmarx,
  cursor: SiCursor,
  datadog: SiDatadog,
  elastic: SiElastic,
  falco: SiFalco,
  flux: SiFlux,
  github: SiGithub,
  github_actions: SiGithubactions,
  github_copilot: SiGithubcopilot,
  gitlab: SiGitlab,
  google_cloud: SiGooglecloud,
  grafana: SiGrafana,
  jenkins: SiJenkins,
  jfrog: SiJfrog,
  jira: SiJira,
  kubernetes: SiKubernetes,
  nexus: SiSonatype,
  openshift: SiRedhatopenshift,
  prisma: SiPrisma,
  prometheus: SiPrometheus,
  rancher: SiRancher,
  sonarqube: SiSonarqubeserver,
  tekton: SiTekton,
  trivy: SiTrivy,
  blackduck: FaShieldHalved,
  harness: FaCode,
  openai: FaCode,
  servicenow: FaCloud,
};

export function ProviderIcon({
  icon,
  logoPath,
  logoUrl,
  label,
  className = "size-4",
}: {
  icon: string;
  logoPath?: string | undefined;
  logoUrl?: string | undefined;
  label: string;
  className?: string;
}) {
  const imageSource = logoPath ?? logoUrl;
  if (imageSource) return <img src={imageSource} alt={`${label} logo`} className={className} />;
  const Icon = providerIcons[icon];
  if (Icon) return <Icon className={className} aria-label={`${label} logo`} />;
  return <WorkflowIcon name="Boxes" className={className} />;
}
