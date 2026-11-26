import { Fragment } from "react";

import { cn } from "@/lib/utils";
import type { Health, RunStatus } from "@/lib/orchestra-data";
import { healthLabel, statusLabel } from "@/lib/orchestra-data";

const tone = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-info/30 bg-info/10 text-info",
  neutral: "border-border bg-muted/40 text-muted-foreground",
} as const;

const healthTone: Record<Health, keyof typeof tone> = {
  healthy: "success",
  degraded: "warning",
  failed: "danger",
  provisioning: "info",
};

const runTone: Record<RunStatus, keyof typeof tone> = {
  succeeded: "success",
  running: "info",
  failed: "danger",
  awaiting_approval: "warning",
  queued: "neutral",
};

export function Pill({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: keyof typeof tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "mono inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
        tone[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Inline metadata shown as spaced-out values, without separator characters. */
export function MetaList({ items }: { items: React.ReactNode[] }) {
  return (
    <>
      {items.filter(Boolean).map((item, index) => (
        <Fragment key={index}>
          {index > 0 ? " " : null}
          <span className="mr-3 last:mr-0">{item}</span>
        </Fragment>
      ))}
    </>
  );
}

export function HealthPill({ health }: { health: Health }) {
  return (
    <Pill variant={healthTone[health]}>
      <span className="size-1.5 rounded-full bg-current" />
      {healthLabel[health]}
    </Pill>
  );
}

export function StatusPill({ status }: { status: RunStatus }) {
  return (
    <Pill variant={runTone[status]}>
      <span
        className={cn("size-1.5 rounded-full bg-current", status === "running" && "animate-pulse")}
      />
      {statusLabel[status]}
    </Pill>
  );
}

export function Metric({
  label,
  value,
  hint,
  trend,
}: {
  label: string;
  value: string;
  hint?: string;
  trend?: "up" | "down" | "flat";
}) {
  return (
    <div className="panel p-4">
      <p className="mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
      {hint ? (
        <p
          className={cn(
            "mt-1 text-xs",
            trend === "up" && "text-success",
            trend === "down" && "text-destructive",
            (!trend || trend === "flat") && "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
