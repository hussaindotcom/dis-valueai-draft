import { useEffect, useRef, useState } from "react";
import { Loader2, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { platformApi, type ValidationConversation, type ValidationMatch } from "@/lib/platform-api";

const active = new Set([
  "queued",
  "validating",
  "testing",
  "approving",
  "publishing",
  "publication_failed",
]);

export function ValidationAssistantPanel({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
}) {
  const [conversation, setConversation] = useState<ValidationConversation | null>(null);
  const [history, setHistory] = useState<ValidationConversation[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const initialized = useRef(false);
  const completed = useRef(new Set<string>());
  const completionCallback = useRef(onComplete);
  completionCallback.current = onComplete;

  useEffect(() => {
    if (!open || initialized.current) return;
    let cancelled = false;
    void platformApi
      .listValidationConversations()
      .then(({ items }) => {
        if (cancelled) return;
        initialized.current = true;
        setHistory(items);
        if (items[0]) setConversation(items[0]);
      })
      .catch((reason) => {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : "Unable to load conversations");
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const conversationId = conversation?.id;
  const conversationStatus = conversation?.status;
  useEffect(() => {
    if (!conversationId || !conversationStatus || !active.has(conversationStatus)) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await platformApi.getValidationConversation(conversationId!);
        if (cancelled) return;
        setConversation(next);
        setError("");
        if (next.status === "published" && !completed.current.has(next.id)) {
          completed.current.add(next.id);
          completionCallback.current();
        }
        if (active.has(next.status)) timer = setTimeout(poll, 1500);
      } catch (reason) {
        if (!cancelled) {
          setError(
            reason instanceof Error ? reason.message : "Unable to refresh validation progress",
          );
          timer = setTimeout(poll, 4000);
        }
      }
    }
    timer = setTimeout(poll, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [conversationId, conversationStatus]);

  async function search() {
    if (!prompt.trim()) return;
    setBusy(true);
    setError("");
    try {
      const next = await platformApi.searchValidationCapabilities(prompt.trim());
      setConversation(next);
      setHistory((current) => [next, ...current.filter((item) => item.id !== next.id)]);
      setPrompt("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }
  async function confirm(match: ValidationMatch) {
    if (!conversation) return;
    setBusy(true);
    setError("");
    try {
      setConversation(
        await platformApi.confirmValidationCapability(
          conversation.id,
          match.candidateId,
          match.digest,
        ),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Confirmation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      hidden={!open}
      aria-label="Capability validation assistant"
      className="panel overflow-hidden border-primary/20"
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <h2 className="font-semibold">Validate with AI</h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close validation chat">
          <X className="size-4" />
        </Button>
      </div>
      <div className="space-y-4 p-5">
        {import.meta.env.DEV && import.meta.env["VITE_LOCAL_VALIDATION_DEMO"] === "true" && (
          <p className="rounded-lg bg-warning/10 p-3 text-sm">
            Local capability fixtures; matching uses the configured model. No live provider calls.
            Publication uses the local catalog.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Describe a discovered capability. Confirm the exact match before testing and publication
          begin.
        </p>
        {history.length > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Conversation
            <select
              aria-label="Validation conversation"
              className="max-w-full rounded border border-border bg-background p-2"
              value={conversation?.id ?? ""}
              onChange={(event) => {
                const item = history.find((h) => h.id === event.target.value);
                if (item) {
                  setConversation(item);
                  void platformApi
                    .getValidationConversation(item.id)
                    .then(setConversation)
                    .catch((reason) => setError(String(reason)));
                }
              }}
            >
              {history.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.messages[0]?.text.slice(0, 70)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div
          className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl bg-muted/20 p-3"
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {!conversation && (
            <p className="p-2 text-sm text-muted-foreground">
              Try: ?Validate the capability that checks release status.?
            </p>
          )}
          {conversation?.messages.map((message, index) => (
            <div
              key={`${conversation.id}-${index}`}
              className={`max-w-[95%] rounded-xl px-4 py-3 text-sm ${message.role === "user" ? "ml-auto bg-primary/10" : "border border-border bg-background"}`}
            >
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                {message.role === "user" ? "You" : "Validation assistant"}
              </p>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
            </div>
          ))}
          {conversation?.status === "awaiting_confirmation" && (
            <div className="grid gap-3 md:grid-cols-2">
              {conversation.matches.map((match) => (
                <div
                  key={match.candidateId}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <h3 className="text-sm font-semibold">{match.title}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {match.provider} / {match.version} / {match.riskLevel} risk
                  </p>
                  <p className="mt-2 break-all text-xs text-muted-foreground">
                    {match.capabilityId}
                  </p>
                  <p className="mt-1 break-all font-mono text-[10px] text-muted-foreground">
                    {match.digest}
                  </p>
                  <Button
                    size="sm"
                    disabled={busy}
                    className="mt-3"
                    onClick={() => void confirm(match)}
                  >
                    Confirm validation and publication
                  </Button>
                </div>
              ))}
            </div>
          )}
          {conversation?.report && (
            <details
              key={`evidence-${conversation.id}`}
              className="rounded-xl border border-border bg-background p-3"
            >
              <summary className="cursor-pointer text-sm text-primary">View test evidence</summary>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs">
                {JSON.stringify(conversation.report, null, 2)}
              </pre>
            </details>
          )}
        </div>
        {conversation && (
          <p className="text-xs text-muted-foreground">
            {conversation.mode} / {conversation.status.replaceAll("_", " ")}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <form
          className="flex items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <Textarea
            aria-label="Capability validation request"
            placeholder="Which capability would you like to validate?"
            maxLength={2000}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            disabled={
              busy ||
              Boolean(
                conversation &&
                active.has(conversation.status) &&
                conversation.status !== "publication_failed",
              )
            }
            className="min-h-20 flex-1"
          />
          <Button
            type="submit"
            disabled={
              busy ||
              !prompt.trim() ||
              Boolean(
                conversation &&
                active.has(conversation.status) &&
                conversation.status !== "publication_failed",
              )
            }
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            <span className="ml-2">Send</span>
          </Button>
        </form>
      </div>
    </section>
  );
}
