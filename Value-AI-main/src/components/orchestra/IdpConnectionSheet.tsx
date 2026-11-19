import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ConnectionNode, IdpField } from "@/lib/idp-connections";
import { testIdpConnection, saveIdpIntegration, getIdpConnection } from "@/lib/idp-api";

type IdpConnectionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entryId: string;
  title: string;
  description?: string;
  root: ConnectionNode;
  onSaved?: (detail?: string, values?: Record<string, string>) => void;
};

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pr-9"
        autoComplete="off"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
        aria-label={visible ? "Hide value" : "Show value"}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

type ChoiceNode = Extract<ConnectionNode, { kind: "choice" }>;
type FieldsNode = Extract<ConnectionNode, { kind: "fields" }>;

function resolveLevels(root: ConnectionNode, path: string[]) {
  const levels: { node: ChoiceNode; index: number }[] = [];
  let node = root;
  let i = 0;
  while (node.kind === "choice") {
    levels.push({ node, index: i });
    const chosenId = path[i];
    const next = chosenId ? node.options.find((o) => o.id === chosenId) : undefined;
    if (!next) return { levels, leaf: null as FieldsNode | null };
    node = next;
    i++;
  }
  return { levels, leaf: node };
}

// Walks down through the first option at every choice level, so a leaf's
// fields are always reachable and visible without requiring a click at
// every intermediate level.
function defaultPath(node: ConnectionNode): string[] {
  if (node.kind === "fields") return [];
  const first = node.options[0];
  if (!first) return [];
  return [first.id, ...defaultPath(first)];
}

export function IdpConnectionSheet({
  open,
  onOpenChange,
  entryId,
  title,
  description,
  root,
  onSaved,
}: IdpConnectionSheetProps) {
  const [path, setPath] = useState<string[]>(() => defaultPath(root));
  const [values, setValues] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [existingFileName, setExistingFileName] = useState<string | undefined>();
  const [configuredSecretFields, setConfiguredSecretFields] = useState<Set<string>>(
    () => new Set(),
  );
  const [connectionState, setConnectionState] = useState<
    "idle" | "testing" | "connected" | "error"
  >("idle");
  const [connectionMessage, setConnectionMessage] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [hydrating, setHydrating] = useState(true);

  // If this entry is already connected, prefill only its non-secret values.
  // The backend reports which secret fields are configured without returning
  // their decrypted values.
  // A fresh Test is still required before Save unlocks again, even though
  // this data was previously verified: field values could be stale, and a
  // prior test result should never be trusted blindly.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setHydrating(true);
    setValues(
      entryId.startsWith("agent_based.") || entryId === "score" ? { request_format: "direct" } : {},
    );
    setPath(defaultPath(root));
    setFile(null);
    setExistingFileName(undefined);
    setConfiguredSecretFields(new Set());
    async function hydrate() {
      const detail = await getIdpConnection(entryId);
      if (cancelled) return;
      if (detail) {
        setPath(
          entryId === "score" && detail.path.length === 0
            ? [detail.fields["swagger_path"] ? "swagger" : "a2a"]
            : detail.path,
        );
        setValues(
          entryId.startsWith("agent_based")
            ? {
                ...detail.fields,
                request_format: detail.fields["request_format"] || "message",
                display_name: detail.fields["display_name"] || detail.display_name || "A2A Agent",
              }
            : detail.fields,
        );
        setConfiguredSecretFields(new Set(detail.configured_secret_fields));
        setExistingFileName(detail.file_name ?? undefined);
      }
      setHydrating(false);
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [open, entryId, root]);

  const { levels, leaf } = resolveLevels(root, path);

  const requiredFieldsFilled = leaf
    ? leaf.fields.every((field) => {
        if (field.optional) return true;
        if (field.kind === "file") return Boolean(file) || Boolean(existingFileName);
        if (field.kind === "secret" && configuredSecretFields.has(field.key)) return true;
        return Boolean(values[field.key]?.trim());
      })
    : false;

  function choose(levelIndex: number, optionId: string) {
    const level = levels[levelIndex];
    if (!level) return;
    const chosenNode = level.node.options.find((o) => o.id === optionId);
    const tail = chosenNode ? defaultPath(chosenNode) : [];
    setPath((prev) => [...prev.slice(0, levelIndex), optionId, ...tail]);
    setValues(entryId === "score" && optionId === "a2a" ? { request_format: "direct" } : {});
    setFile(null);
    setExistingFileName(undefined);
    setConfiguredSecretFields(new Set());
    setConnectionState("idle");
    setConnectionMessage(undefined);
  }

  function setValue(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    // Field values changed since the last successful test, so require a
    // fresh test before Save is allowed again.
    if (connectionState !== "idle") {
      setConnectionState("idle");
      setConnectionMessage(undefined);
    }
  }

  async function handleTest() {
    setConnectionState("testing");
    setConnectionMessage(undefined);
    const result = await testIdpConnection(entryId, path, values, file);
    setConnectionMessage(result.message);
    setConnectionState(result.success ? "connected" : "error");
  }

  async function handleSave() {
    setSaving(true);
    const result = await saveIdpIntegration(entryId, path, values, file);
    setSaving(false);
    if (result.success) {
      if (result.discovery_status === "failed") {
        toast.warning(`${title} connection saved, but discovery failed`, {
          description: result.message,
        });
      } else {
        toast.success(result.message ?? `${title} connection saved`);
      }
      onSaved?.(leaf?.label, values);
      onOpenChange(false);
    } else {
      toast.error(result.message ?? `Couldn't save the ${title} connection`);
    }
  }

  const isConnected = connectionState === "connected";

  function renderField(field: IdpField) {
    if (field.kind === "select") {
      return (
        <Select
          value={values[field.key] ?? ""}
          onValueChange={(value) => setValue(field.key, value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select a format" />
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }
    if (field.kind === "file") {
      return (
        <div>
          <input
            type="file"
            id={`file-${field.key}`}
            accept={field.accept}
            className="hidden"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              if (connectionState !== "idle") {
                setConnectionState("idle");
                setConnectionMessage(undefined);
              }
            }}
          />
          <label
            htmlFor={`file-${field.key}`}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground hover:bg-muted/40"
          >
            <Upload className="size-4" />
            {file
              ? file.name
              : existingFileName
                ? `Using previously uploaded: ${existingFileName} (click to replace)`
                : "Upload Kubeconfig file"}
          </label>
        </div>
      );
    }
    if (field.kind === "secret") {
      return (
        <div>
          <SecretInput
            value={values[field.key] ?? ""}
            onChange={(v) => setValue(field.key, v)}
            placeholder={
              configuredSecretFields.has(field.key)
                ? "Saved credential — leave blank to keep it"
                : "Enter a new credential"
            }
          />
          {configuredSecretFields.has(field.key) && !values[field.key] ? (
            <p className="mt-1 text-[11px] text-muted-foreground">
              A credential is configured. Leave this blank to keep it unchanged.
            </p>
          ) : null}
        </div>
      );
    }
    return (
      <Input
        value={values[field.key] ?? ""}
        onChange={(e) => setValue(field.key, e.target.value)}
        placeholder={field.placeholder}
      />
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>

        {hydrating ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading saved configuration...
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {levels.map((level) => (
              <section key={level.node.id}>
                <h3 className="mb-3 text-sm font-semibold">{level.node.label}</h3>
                <div className="flex flex-wrap gap-2">
                  {level.node.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => choose(level.index, opt.id)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                        path[level.index] === opt.id
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:bg-muted/50",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </section>
            ))}

            {leaf && (
              <>
                <section>
                  <h3 className="mb-3 text-sm font-semibold">Connection details</h3>
                  <div className="space-y-3">
                    {leaf.fields.map((field) => (
                      <div key={field.key}>
                        <Label className="mb-1.5 block text-xs text-muted-foreground">
                          {field.label}
                          {field.optional ? " (optional)" : ""}
                        </Label>
                        {renderField(field)}
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 text-sm font-semibold">Test connection</h3>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleTest}
                    disabled={connectionState === "testing" || !requiredFieldsFilled}
                  >
                    {connectionState === "testing" ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Testing...
                      </>
                    ) : (
                      "Test connection"
                    )}
                  </Button>
                  {!requiredFieldsFilled && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Fill in all required fields above to test the connection.
                    </p>
                  )}
                  {connectionState === "connected" && (
                    <Alert className="mt-3 border-success/30 bg-success/10 [&>svg]:text-success">
                      <CheckCircle2 />
                      <AlertDescription className="text-success">
                        {connectionMessage ?? "Connected"}
                      </AlertDescription>
                    </Alert>
                  )}
                  {connectionState === "error" && (
                    <Alert variant="destructive" className="mt-3">
                      <AlertCircle />
                      <AlertDescription>
                        {connectionMessage ?? "Connection failed"}
                      </AlertDescription>
                    </Alert>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        <div className="mt-6 flex gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!isConnected || saving}
            onClick={handleSave}
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Saving...
              </>
            ) : (
              "Save integration"
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
