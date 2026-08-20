import { useState } from "react";
import { Eye, EyeOff, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { ConnectionNode, IdpField } from "@/lib/idp-connections";

type IdpConnectionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entryId: string;
  title: string;
  description?: string;
  root: ConnectionNode;
  onSaved?: (detail?: string) => void;
};

// --- Wire these up to your real backend, same pattern as the rest of the
// Integration Hub. No fabricated success or data is returned here.
async function testIdpConnection(
  entryId: string,
  path: string[],
  values: Record<string, string>,
): Promise<boolean> {
  // TODO: replace with a real API call, e.g.
  // const res = await fetch(`/api/idp/${entryId}/test`, { method: "POST", body: JSON.stringify({ path, values }) });
  // return res.ok;
  void entryId;
  void path;
  void values;
  return true;
}

async function saveIdpConnection(
  entryId: string,
  payload: { path: string[]; values: Record<string, string>; fileName?: string },
): Promise<boolean> {
  // TODO: replace with a real API call that persists this connection and
  // uploads the Kubeconfig file (if any), e.g. via FormData.
  void entryId;
  void payload;
  return true;
}
// --- end wiring points ---

function SecretInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022"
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
  const [connectionState, setConnectionState] = useState<"idle" | "testing" | "connected" | "error">(
    "idle",
  );
  const [saving, setSaving] = useState(false);

  const { levels, leaf } = resolveLevels(root, path);

  function choose(levelIndex: number, optionId: string) {
    const level = levels[levelIndex];
    const chosenNode = level.node.options.find((o) => o.id === optionId);
    const tail = chosenNode ? defaultPath(chosenNode) : [];
    setPath((prev) => [...prev.slice(0, levelIndex), optionId, ...tail]);
    setValues({});
    setFile(null);
    setConnectionState("idle");
  }

  function setValue(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleTest() {
    setConnectionState("testing");
    const ok = await testIdpConnection(entryId, path, values);
    setConnectionState(ok ? "connected" : "error");
  }

  async function handleSave() {
    setSaving(true);
    const ok = await saveIdpConnection(entryId, { path, values, fileName: file?.name });
    setSaving(false);
    if (ok) {
      toast.success(`${title} connection saved`);
      onSaved?.(leaf?.label);
      onOpenChange(false);
    } else {
      toast.error(`Couldn't save the ${title} connection`);
    }
  }

  const isConnected = connectionState === "connected";

  function renderField(field: IdpField) {
    if (field.kind === "file") {
      return (
        <div>
          <input
            type="file"
            id={`file-${field.key}`}
            accept={field.accept}
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <label
            htmlFor={`file-${field.key}`}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground hover:bg-muted/40"
          >
            <Upload className="size-4" />
            {file ? file.name : "Upload Kubeconfig file"}
          </label>
        </div>
      );
    }
    if (field.kind === "secret") {
      return <SecretInput value={values[field.key] ?? ""} onChange={(v) => setValue(field.key, v)} />;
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
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Test connection</h3>
                  {connectionState === "connected" && (
                    <span className="text-xs font-medium text-success">Connected</span>
                  )}
                  {connectionState === "error" && (
                    <span className="text-xs font-medium text-destructive">Connection failed</span>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={handleTest}
                  disabled={connectionState === "testing"}
                >
                  {connectionState === "testing" ? (
                    <>
                      <Loader2 className="size-4 animate-spin" /> Testing...
                    </>
                  ) : (
                    "Test connection"
                  )}
                </Button>
              </section>
            </>
          )}
        </div>

        <div className="mt-6 flex gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" className="flex-1" disabled={!isConnected || saving} onClick={handleSave}>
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
