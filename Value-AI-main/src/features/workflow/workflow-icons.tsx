import {
  Activity,
  Boxes,
  FileSearch,
  Gauge,
  GitBranch,
  Headset,
  ListChecks,
  Network,
  Package,
  Rocket,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  Activity,
  Boxes,
  FileSearch,
  Gauge,
  GitBranch,
  Headset,
  ListChecks,
  Network,
  Package,
  Rocket,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Workflow,
};

export function WorkflowIcon({
  name,
  className,
}: {
  name?: string | undefined;
  className?: string;
}) {
  const Icon = (name && icons[name]) || Boxes;
  return <Icon className={className} />;
}
