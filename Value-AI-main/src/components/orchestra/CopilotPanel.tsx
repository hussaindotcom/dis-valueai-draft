import { useState } from "react";
import { Sparkle, Send, CornerDownLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

type Msg = { role: "user" | "assistant"; content: string; plan?: string[] };

const seed: Msg[] = [
  {
    role: "assistant",
    content:
      "I'm your Orchestra copilot. Describe the intent — I'll propose an architecture, generate the workflow, and explain the Terraform plan before anything is applied.",
  },
  {
    role: "user",
    content: "Deploy a Node.js payments API with PostgreSQL and Redis in production on EKS, ap-southeast-1.",
  },
  {
    role: "assistant",
    content:
      "Proposed architecture for payments-api (production, ap-southeast-1). 7 resources, 18 policies evaluated, estimated $4,820/month. Generated workflow payments-deploy with a manual approval gate before apply.",
    plan: [
      "aws.vpc production · 3 AZ, private subnets, flow logs",
      "aws.eks production · 1.31, managed nodegroup 6x m7g.large, IRSA",
      "aws.rds postgres 16 · db.r6g.large, multi-AZ, KMS",
      "aws.elasticache redis · cache.r7g.large, TLS in transit",
      "aws.alb internal · TLS 1.2+, WAF attached",
      "aws.s3 + aws.kms + aws.secretsmanager · encrypted artifacts and secrets",
      "aws.cloudwatch · dashboards, p99 latency + 5xx alarms",
    ],
  },
];

const suggestions = [
  "Increase PostgreSQL to db.r6g.large",
  "Explain the plan for wf-run-4821",
  "Why did claims-intake fail its OPA policy?",
  "Roll back quote-engine to v3.4.0",
];

export function CopilotPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [messages, setMessages] = useState<Msg[]>(seed);
  const [draft, setDraft] = useState("");

  const send = (text: string) => {
    const value = text.trim();
    if (!value) return;
    setMessages((prev) => [
      ...prev,
      { role: "user", content: value },
      {
        role: "assistant",
        content:
          "Parsed intent and matched 1 target resource. I generated a delta, ran policy checks (18/18 pass) and produced a Terraform plan. Production changes require approval before apply.",
        plan: [
          "terraform.plan · 1 to change, 0 to add, 0 to destroy",
          "cost.estimate · +$180/month",
          "approval.request · routed to environment.approver (prod)",
        ],
      },
    ]);
    setDraft("");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 border-border bg-surface p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border p-4">
          <SheetTitle className="flex items-center gap-2 text-base">
            <span className="grid size-7 place-items-center rounded-md bg-primary/15 text-primary">
              <Sparkle className="size-4" />
            </span>
            Orchestra Copilot
            <Badge variant="outline" className="mono ml-auto text-[10px] text-muted-foreground">
              intent → infrastructure
            </Badge>
          </SheetTitle>
        </SheetHeader>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                {m.role === "user" ? (
                  <p className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">
                    {m.content}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm leading-relaxed text-foreground">{m.content}</p>
                    {m.plan ? (
                      <ul className="space-y-1 rounded-lg border border-border bg-background/60 p-3">
                        {m.plan.map((line) => (
                          <li key={line} className="mono flex gap-2 text-[11px] text-muted-foreground">
                            <span className="text-primary">›</span>
                            {line}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>

        <div className="border-t border-border p-4">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                {s}
              </button>
            ))}
          </div>
          <div className="relative">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(draft);
                }
              }}
              placeholder="Describe what you need..."
              className="min-h-20 resize-none bg-background pr-12"
            />
            <Button
              size="icon"
              className="absolute bottom-2 right-2 size-8"
              onClick={() => send(draft)}
              aria-label="Send message"
            >
              <Send className="size-4" />
            </Button>
          </div>
          <p className="mono mt-2 flex items-center gap-1 text-[10px] text-muted-foreground">
            <CornerDownLeft className="size-3" /> Enter to send · plans always require approval in production
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
