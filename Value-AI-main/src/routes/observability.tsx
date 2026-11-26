import { createFileRoute } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/orchestra/AppShell";
import { MetaList, Metric, Pill, SectionTitle } from "@/components/orchestra/primitives";
import { alerts, metricSeries } from "@/lib/orchestra-data";

export const Route = createFileRoute("/observability")({
  head: () => ({
    meta: [
      { title: "Observability — Orchestra" },
      {
        name: "description",
        content:
          "Metrics, logs, alerts and SLO burn across every managed application and environment.",
      },
      { property: "og:title", content: "Observability — Orchestra" },
      {
        property: "og:description",
        content: "CloudWatch and OpenTelemetry signals wired automatically on provision.",
      },
    ],
  }),
  component: ObservabilityPage,
});

function ObservabilityPage() {
  return (
    <AppShell title="Observability" breadcrumb={["operate", "observability"]}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Availability (30d)" value="99.96%" hint="SLO 99.9%" trend="up" />
          <Metric label="p99 latency" value="168 ms" hint="-6% vs 24h" trend="up" />
          <Metric label="Error budget" value="42% left" hint="claims-intake burning" trend="down" />
          <Metric
            label="Active alerts"
            value={String(alerts.length)}
            hint="1 critical"
            trend="down"
          />
        </div>

        <div className="panel p-4">
          <SectionTitle
            title="Cross-application signals"
            description="Requests, latency and error rate, last 24h"
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metricSeries}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="t"
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                />
                <YAxis
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="requests"
                  stroke="var(--chart-2)"
                  fill="var(--chart-2)"
                  fillOpacity={0.15}
                  name="requests"
                />
                <Area
                  type="monotone"
                  dataKey="latency"
                  stroke="var(--chart-1)"
                  fill="var(--chart-1)"
                  fillOpacity={0.15}
                  name="p99 ms"
                />
                <Area
                  type="monotone"
                  dataKey="errors"
                  stroke="var(--chart-4)"
                  fill="var(--chart-4)"
                  fillOpacity={0.2}
                  name="% errors"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4">
          <SectionTitle title="Alerts" description="Routed to Slack and Jira by policy" />
          <div className="space-y-2">
            {alerts.map((a) => (
              <div
                key={a.title}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background/40 p-2.5"
              >
                <Pill
                  variant={
                    a.severity === "critical"
                      ? "danger"
                      : a.severity === "warning"
                        ? "warning"
                        : "info"
                  }
                >
                  {a.severity}
                </Pill>
                <span className="text-xs">{a.title}</span>
                <span className="mono ml-auto text-[11px] text-muted-foreground">
                  <MetaList items={[a.app, a.when]} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
