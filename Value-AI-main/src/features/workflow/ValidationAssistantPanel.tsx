import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  platformApi,
  type ValidationConversation,
  type ValidationConversationSummary,
  type ValidationMatch,
} from "@/lib/platform-api";

function resolveInputSchema(
  raw: Record<string, unknown>,
  root: NonNullable<ValidationConversation["inputRequest"]>["schema"],
): Record<string, unknown> {
  let schema = raw;
  const seen = new Set<string>();
  while (typeof schema.$ref === "string" && !seen.has(schema.$ref)) {
    const ref = schema.$ref;
    seen.add(ref);
    const match = /^#\/(\$defs|definitions)\/(.+)$/.exec(ref);
    if (!match) break;
    const name = match[2]!.replaceAll("~1", "/").replaceAll("~0", "~");
    const definition = match[1] === "$defs" ? root.$defs?.[name] : root.definitions?.[name];
    if (!definition) break;
    schema = {
      ...definition,
      ...Object.fromEntries(Object.entries(schema).filter(([key]) => key !== "$ref")),
    };
  }
  return schema;
}

const active = new Set([
  "queued",
  "validating",
  "testing",
  "approving",
  "publishing",
  "publication_failed",
]);
const SEARCH_RECOVERY_ATTEMPTS = 12;
const SEARCH_RECOVERY_INTERVAL_MS = 5000;

function validationCheckLabel(check: string, scenario: string) {
  const labels: Record<string, string> = {
    IDENTITY_DEFINITION_VALIDATION: "Capability identity, version, owner, and executor metadata",
    SEMANTIC_VALIDATION: "Operation scopes, environment policy, timeout, and workflow schemas",
    CONTRACT_VALIDATION: "Input and output JSON Schema definitions",
    POLICY_OWNERSHIP_VALIDATION: "Ownership and publication policy",
    synthetic_input: "Generated synthetic inputs satisfy the input schema",
    output_schema: "Simulated success output satisfies the output schema",
    error_classification: `Simulated ${scenario.replaceAll("_", " ")} error is classified correctly`,
    fixture_absent: "Synthetic write/delete fixture cleanup or restore",
  };
  return labels[check] ?? check.replaceAll("_", " ");
}

function validationCheckCriteria(check: string): string {
  const criteria: Record<string, string> = {
    IDENTITY_DEFINITION_VALIDATION:
      "Capability ID matches its adapter; version, plane, owner, tool, and connection reference are valid.",
    SEMANTIC_VALIDATION:
      "Operation scopes, production approval policy, supported environments, timeout range, and closed workflow port schemas meet policy.",
    CONTRACT_VALIDATION:
      "Input and output definitions are valid JSON Schemas and meet the capability contract.",
    POLICY_OWNERSHIP_VALIDATION:
      "Capability owner matches adapter owner; high-risk approval and lifecycle policy are satisfied.",
    synthetic_input: "Generated synthetic request validates against the displayed input schema.",
    output_schema: "The simulated success response validates against the displayed output schema.",
    error_classification:
      "The simulator's returned error category matches the expected category for this scenario.",
    fixture_absent:
      "The simulated disposable fixture is restored or removed; no live resource is touched.",
  };
  return criteria[check] ?? "The validation rule passed.";
}

function formatEvidenceValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2) ?? String(value);
}

function summarizeConversation(
  conversation: ValidationConversation,
): ValidationConversationSummary {
  return {
    id: conversation.id,
    status: conversation.status,
    mode: conversation.mode,
    messages: conversation.messages.slice(0, 1),
  };
}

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
  const [history, setHistory] = useState<ValidationConversationSummary[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [testValues, setTestValues] = useState<Record<string, string>>({});
  const initialized = useRef(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const completed = useRef(new Set<string>());
  const completionCallback = useRef(onComplete);
  completionCallback.current = onComplete;

  useEffect(() => {
    if (!open || initialized.current) return;
    let cancelled = false;
    async function loadHistory() {
      try {
        const { items } = await platformApi.listValidationConversations();
        if (cancelled) return;
        initialized.current = true;
        setHistory(items);
        if (items[0]) {
          const latest = await platformApi.getValidationConversation(items[0].id);
          if (!cancelled) setConversation(latest);
        }
      } catch (reason) {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : "Unable to load conversations");
      }
    }
    void loadHistory();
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
        if (["published", "completed"].includes(next.status) && !completed.current.has(next.id)) {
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

  const inputRequestId = conversation?.inputRequest?.id;
  useEffect(() => {
    setTestValues({});
  }, [inputRequestId]);

  async function submitInputs() {
    if (!conversation?.inputRequest) return;
    setBusy(true);
    setError("");
    try {
      const values: Record<string, unknown> = {};
      for (const [name, rawSchema] of Object.entries(conversation.inputRequest.schema.properties)) {
        const schema = resolveInputSchema(rawSchema, conversation.inputRequest.schema);
        const raw = testValues[name] ?? "";
        const types = Array.isArray(schema.type) ? schema.type : [schema.type];
        const type = types.find((value) => value !== "null");
        if (Array.isArray(schema.enum)) values[name] = JSON.parse(raw);
        else if (type === "integer" || type === "number") {
          if (!raw.trim() || !Number.isFinite(Number(raw)))
            throw new Error(`Enter a valid number for ${name}`);
          values[name] = Number(raw);
        } else if (type === "boolean" || type === "object" || type === "array") {
          values[name] = JSON.parse(raw);
        } else values[name] = raw;
      }
      const next = await platformApi.submitValidationInputs(
        conversation.id,
        conversation.inputRequest.id,
        values,
      );
      setConversation(next);
      setHistory((current) => [
        summarizeConversation(next),
        ...current.filter((item) => item.id !== next.id),
      ]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to submit test inputs");
    } finally {
      setBusy(false);
    }
  }

  async function search() {
    if (!prompt.trim()) return;
    const previousConversationIds = new Set(history.map((item) => item.id));
    setBusy(true);
    setError("");
    try {
      const next = await platformApi.searchValidationCapabilities(prompt.trim());
      setConversation(next);
      setHistory((current) => [
        summarizeConversation(next),
        ...current.filter((item) => item.id !== next.id),
      ]);
      setPrompt("");
    } catch (reason) {
      if (reason instanceof TypeError) {
        setError("Search connection was interrupted. Checking for saved results...");
        try {
          let historyLookupError: TypeError | null = null;
          for (let attempt = 0; attempt < SEARCH_RECOVERY_ATTEMPTS; attempt += 1) {
            if (attempt > 0) {
              await new Promise((resolve) => setTimeout(resolve, SEARCH_RECOVERY_INTERVAL_MS));
            }
            let items: ValidationConversationSummary[];
            try {
              ({ items } = await platformApi.listValidationConversations());
              historyLookupError = null;
            } catch (lookupError) {
              if (!(lookupError instanceof TypeError)) throw lookupError;
              historyLookupError = lookupError;
              continue;
            }
            setHistory(items);
            const saved = items.find(
              (item) =>
                !previousConversationIds.has(item.id) &&
                item.messages.some(
                  (message) => message.role === "user" && message.text === prompt.trim(),
                ),
            );
            if (saved) {
              const recovered = await platformApi.getValidationConversation(saved.id);
              setConversation(recovered);
              setPrompt("");
              return;
            }
          }
          setError(
            historyLookupError
              ? `Search failed (${reason.message}); could not reconnect to conversation history (${historyLookupError.message}).`
              : "Search connection failed. No saved result appeared after 60 seconds; your prompt is still here.",
          );
        } catch (recoveryError) {
          const recoveryMessage =
            recoveryError instanceof Error ? recoveryError.message : "history lookup failed";
          setError(
            `Search failed (${reason.message}); could not check saved searches (${recoveryMessage}).`,
          );
        }
      } else {
        setError(reason instanceof Error ? reason.message : "Search failed");
      }
    } finally {
      setBusy(false);
    }
  }

  function startNewSearch() {
    setConversation(null);
    setPrompt("");
    setError("");
    setTestValues({});
    promptRef.current?.focus();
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
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={startNewSearch}
            aria-label="Start a new validation search"
          >
            <Plus className="mr-1 size-4" />
            New search
          </Button>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close validation chat">
            <X className="size-4" />
          </Button>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {import.meta.env.DEV && import.meta.env["VITE_LOCAL_VALIDATION_DEMO"] === "true" && (
          <p className="rounded-lg bg-warning/10 p-3 text-sm">
            Local capability fixtures; matching uses the configured model. No live provider calls.
            Publication uses the local catalog.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Describe the capability you want to test. Confirm its matching result to validate only
          that capability. Live-discovered capabilities use their saved agent connection and
          non-production test environment. Fixture-only capabilities run as MOCK_VALIDATED and do
          not contact a provider. Writes and deletes require a disposable test resource and verified
          cleanup. A passing run is approved and published to the workflow builder&apos;s Add Node
          catalog.
        </p>
        {history.length > 1 && conversation && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Conversation
            <select
              aria-label="Validation conversation"
              className="max-w-full rounded border border-border bg-background p-2"
              value={conversation?.id ?? ""}
              onChange={(event) => {
                const item = history.find((h) => h.id === event.target.value);
                if (item) {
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
          {conversation?.batch && (
            <section
              aria-label="Mock validation batch progress"
              className="rounded-xl border border-primary/25 bg-background p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">MOCK_VALIDATED batch</p>
                <p className="text-xs text-muted-foreground">
                  {
                    conversation.batch.results.filter(
                      (item) => item.status !== "QUEUED" && item.status !== "RUNNING",
                    ).length
                  }
                  /{conversation.batch.results.length} complete
                </p>
              </div>
              <ul className="space-y-2">
                {conversation.batch.results.map((item) => (
                  <li
                    key={item.candidateId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-2 text-xs"
                  >
                    <span className="min-w-0 flex-1 break-all">
                      {item.capabilityId}{" "}
                      <span className="text-muted-foreground">
                        ({item.operationType ?? "unknown"})
                      </span>
                    </span>
                    <span className="font-semibold">{item.status}</span>
                    {item.publicationStatus && (
                      <span className="text-muted-foreground">
                        publish: {item.publicationStatus}
                      </span>
                    )}
                    {item.reason && <span className="w-full text-destructive">{item.reason}</span>}
                    {item.testInput && (
                      <details className="w-full rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">
                          Synthetic test input (sensitive values redacted)
                        </summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {JSON.stringify(item.testInput, null, 2)}
                        </pre>
                      </details>
                    )}
                    {item.checks?.length ? (
                      <div className="w-full rounded bg-muted/40 p-2">
                        <p className="mb-1 font-semibold">Validation criteria</p>
                        <ul className="space-y-1">
                          {item.checks.map((check, index) => (
                            <li
                              key={`${check.check}-${check.scenario}-${index}`}
                              className="flex items-start gap-2"
                            >
                              <span
                                className={
                                  check.status === "PASS" ? "text-emerald-700" : "text-destructive"
                                }
                              >
                                {check.status}
                              </span>
                              <span>
                                {validationCheckLabel(check.check, check.scenario)}
                                {check.details ? ` — ${check.details}` : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {item.operationTestsExecuted === false && (
                      <p className="w-full text-muted-foreground">
                        Mock operation scenarios did not run because schema validation was blocked.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Mock results verify schemas and simulated flows only—not live provider behavior,
                permissions, or availability.
              </p>
            </section>
          )}
          {conversation?.status === "awaiting_inputs" && conversation.inputRequest && (
            <form
              aria-label="Missing test values"
              className="space-y-3 rounded-xl border border-primary/30 bg-background p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void submitInputs();
              }}
            >
              <p className="text-sm font-medium">
                {conversation.inputRequest.schema.properties.validationApproach
                  ? "Choose how to validate this capability"
                  : "Provide missing test values to resume this validation"}
              </p>
              <p className="text-xs text-muted-foreground">
                Values apply to this conversation only. Use saved connections for credentials.
              </p>
              {Object.entries(conversation.inputRequest.schema.properties).map(
                ([name, rawSchema]) => {
                  const schema = resolveInputSchema(rawSchema, conversation.inputRequest!.schema);
                  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
                  const type = types.find((value) => value !== "null");
                  const options = Array.isArray(schema.enum)
                    ? schema.enum
                    : type === "boolean"
                      ? [true, false]
                      : null;
                  return (
                    <label key={name} className="block space-y-1 text-sm">
                      <span>{typeof schema.title === "string" ? schema.title : name} *</span>
                      {typeof schema.description === "string" && (
                        <span className="block text-xs text-muted-foreground">
                          {schema.description}
                        </span>
                      )}
                      {options ? (
                        <select
                          required
                          aria-label={name}
                          disabled={busy}
                          className="w-full rounded border border-border bg-background p-2"
                          value={testValues[name] ?? ""}
                          onChange={(event) =>
                            setTestValues((current) => ({ ...current, [name]: event.target.value }))
                          }
                        >
                          <option value="" disabled>
                            Select a value
                          </option>
                          {options.map((value, index) => (
                            <option key={index} value={JSON.stringify(value)}>
                              {String(value)}
                            </option>
                          ))}
                        </select>
                      ) : type === "object" || type === "array" ? (
                        <Textarea
                          required
                          aria-label={name}
                          disabled={busy}
                          placeholder="Enter JSON"
                          value={testValues[name] ?? ""}
                          onChange={(event) =>
                            setTestValues((current) => ({ ...current, [name]: event.target.value }))
                          }
                        />
                      ) : (
                        <input
                          required
                          aria-label={name}
                          disabled={busy}
                          maxLength={10000}
                          type={type === "integer" || type === "number" ? "number" : "text"}
                          step={type === "integer" ? "1" : "any"}
                          className="w-full rounded border border-border bg-background p-2"
                          value={testValues[name] ?? ""}
                          onChange={(event) =>
                            setTestValues((current) => ({ ...current, [name]: event.target.value }))
                          }
                        />
                      )}
                    </label>
                  );
                },
              )}
              <Button type="submit" disabled={busy}>
                {busy ? "Submitting..." : "Submit and resume validation"}
              </Button>
            </form>
          )}
          {conversation?.report && (
            <details
              key={`evidence-${conversation.id}`}
              className="rounded-xl border border-border bg-background p-3"
            >
              <summary className="cursor-pointer text-sm text-primary">View test evidence</summary>
              <div className="mt-3 space-y-3 text-xs">
                {conversation.report.executionMode === "LIVE_EXECUTED" ? (
                  <section className="space-y-2 rounded-lg border border-border p-3">
                    <p className="font-semibold">
                      Live provider execution{" "}
                      {conversation.report.executionTested ? "performed" : "not verified"}
                    </p>
                    <dl className="grid gap-1 text-muted-foreground sm:grid-cols-2">
                      <div>Scope: {conversation.report.validationScope ?? "not reported"}</div>
                      <div>Environment: {conversation.report.environment ?? "not reported"}</div>
                      <div>
                        Behavior assertions:{" "}
                        {conversation.report.behaviorTested ? "observed" : "not verified"}
                      </div>
                      <div>Cleanup: {conversation.report.cleanup ?? "not reported"}</div>
                    </dl>
                    {conversation.report.inputPreviews?.length ? (
                      <details className="rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">
                          Test input previews (sensitive values redacted)
                        </summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {formatEvidenceValue(conversation.report.inputPreviews)}
                        </pre>
                      </details>
                    ) : null}
                    {conversation.report.steps?.length ? (
                      <details className="rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">Execution steps</summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {formatEvidenceValue(conversation.report.steps)}
                        </pre>
                      </details>
                    ) : null}
                  </section>
                ) : (
                  <p className="text-muted-foreground">
                    {conversation.report.validationMode ?? "MOCK_VALIDATED"} /{" "}
                    {conversation.report.scope ?? "schema and simulated operation only"}. Synthetic
                    values only; no provider endpoint or credential was used.
                  </p>
                )}
                {conversation.report.capabilities?.map((evidence) => (
                  <section
                    key={evidence.candidateId}
                    className="space-y-3 rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong className="break-all">{evidence.capabilityId}</strong>
                      <strong>{evidence.status}</strong>
                      <span>
                        Operation: {evidence.operationType ?? "unknown"} / Publish:{" "}
                        {evidence.publicationStatus ?? "not published"}
                      </span>
                    </div>
                    {evidence.executionModel && (
                      <p className="text-muted-foreground">How it ran: {evidence.executionModel}</p>
                    )}
                    {evidence.reason && (
                      <p className="text-destructive">Result: {evidence.reason}</p>
                    )}
                    {evidence.schemas && (
                      <div className="grid gap-3 md:grid-cols-2">
                        {(
                          [
                            ["Input JSON Schema", evidence.schemas.input],
                            ["Output JSON Schema", evidence.schemas.output],
                          ] as const
                        ).map(([title, schema]) => (
                          <details key={title} className="min-w-0 rounded bg-muted/40 p-2">
                            <summary className="cursor-pointer font-semibold">
                              {title} ({evidence.schemas!.dialect}; format checks{" "}
                              {evidence.schemas!.formatChecks.toLowerCase()})
                            </summary>
                            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                              {formatEvidenceValue(schema)}
                            </pre>
                          </details>
                        ))}
                      </div>
                    )}
                    {evidence.testInput && (
                      <details className="rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">
                          Generated synthetic input (sensitive values redacted)
                        </summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {formatEvidenceValue(evidence.testInput)}
                        </pre>
                      </details>
                    )}
                    {evidence.testOutput !== undefined && (
                      <details className="rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">
                          Simulated successful output (sensitive values redacted)
                        </summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {formatEvidenceValue(evidence.testOutput)}
                        </pre>
                      </details>
                    )}
                    {evidence.checks?.length ? (
                      <div className="rounded bg-muted/40 p-2">
                        <p className="mb-2 font-semibold">Validation criteria and results</p>
                        <ul className="space-y-2">
                          {evidence.checks.map((check, index) => (
                            <li
                              key={`${check.check}-${check.scenario}-${index}`}
                              className="flex items-start gap-2"
                            >
                              <span
                                className={
                                  check.status === "PASS" ? "text-emerald-700" : "text-destructive"
                                }
                              >
                                {check.status}
                              </span>
                              <span>
                                <strong>{validationCheckLabel(check.check, check.scenario)}</strong>
                                <span className="block text-muted-foreground">
                                  Criterion: {validationCheckCriteria(check.check)}
                                </span>
                                <span className="block text-muted-foreground">
                                  Scenario: {check.scenario.replaceAll("_", " ")}
                                  {check.details ? ` — ${check.details}` : ""}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {evidence.testCases?.length ? (
                      <div className="space-y-2">
                        <p className="font-semibold">What each simulated test did</p>
                        {evidence.testCases.map((testCase) => (
                          <details
                            key={testCase.scenario}
                            className="rounded border border-border p-2"
                          >
                            <summary className="cursor-pointer">
                              <strong>{testCase.status}</strong>{" "}
                              {testCase.scenario.replaceAll("_", " ")}
                            </summary>
                            <dl className="mt-2 grid gap-2">
                              <div>
                                <dt className="font-semibold">Expected</dt>
                                <dd className="whitespace-pre-wrap break-words">
                                  {testCase.expected}
                                </dd>
                              </div>
                              <div>
                                <dt className="font-semibold">Observed</dt>
                                <dd className="whitespace-pre-wrap break-words">
                                  {formatEvidenceValue(testCase.actual)}
                                </dd>
                              </div>
                              {testCase.input !== undefined && (
                                <div>
                                  <dt className="font-semibold">
                                    Input used (sensitive values redacted)
                                  </dt>
                                  <dd>
                                    <pre className="overflow-x-auto whitespace-pre-wrap break-words">
                                      {formatEvidenceValue(testCase.input)}
                                    </pre>
                                  </dd>
                                </div>
                              )}
                              {testCase.output !== undefined && (
                                <div>
                                  <dt className="font-semibold">Output returned</dt>
                                  <dd>
                                    <pre className="overflow-x-auto whitespace-pre-wrap break-words">
                                      {formatEvidenceValue(testCase.output)}
                                    </pre>
                                  </dd>
                                </div>
                              )}
                            </dl>
                          </details>
                        ))}
                      </div>
                    ) : null}
                    {!evidence.operationTestsExecuted && (
                      <p className="text-muted-foreground">
                        Operation scenarios did not run because schema fixture validation was
                        blocked.
                      </p>
                    )}
                    {evidence.cleanupEvidence && (
                      <details className="rounded bg-muted/40 p-2">
                        <summary className="cursor-pointer font-semibold">
                          In-memory {evidence.operationType} fixture cleanup evidence
                        </summary>
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words">
                          {formatEvidenceValue(evidence.cleanupEvidence)}
                        </pre>
                      </details>
                    )}
                  </section>
                ))}
                {Array.isArray(conversation.report.limitations) ? (
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {conversation.report.limitations.map((limitation) => (
                      <li key={limitation}>{limitation}</li>
                    ))}
                  </ul>
                ) : (
                  conversation.report.limitations && (
                    <p className="text-muted-foreground">{conversation.report.limitations}</p>
                  )
                )}
              </div>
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
            ref={promptRef}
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
