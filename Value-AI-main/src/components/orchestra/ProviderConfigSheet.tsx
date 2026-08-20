import { useState } from "react";
import { Eye, EyeOff, Loader2, Plug } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { providerConfigSchemas, type AuthMethodId, type StaticOption } from "@/lib/integration-schemas";

type ProviderConfigSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providerId: string;
  providerName: string;
  domainLabel: string;
  onSaved?: () => void;
};

// --- Wire these up to your real backend. ---
// They intentionally return no data so the UI never shows fabricated
// integrations. `testProviderConnection` should call your backend, which in
// turn validates the given credentials against the provider's real API.
// `loadResourceOptions` should call your backend to list the requested
// resource type (organizations, repositories, clusters, etc.) for the
// connected account, optionally scoped by `parentValues` for dependent
// dropdowns (e.g. list repositories for the chosen organization).
async function testProviderConnection(
  providerId: string,
  values: Record<string, string>,
): Promise<boolean> {
  // TODO: replace with a real API call, e.g.
  // const res = await fetch(`/api/integrations/${providerId}/test`, { method: "POST", body: JSON.stringify(values) });
  // return res.ok;
  void providerId;
  void values;
  return true;
}

async function loadResourceOptions(
  providerId: string,
  fieldKey: string,
  parentValues: Record<string, string>,
): Promise<StaticOption[]> {
  // TODO: replace with a real API call, e.g.
  // const res = await fetch(`/api/integrations/${providerId}/resources/${fieldKey}`, { method: "POST", body: JSON.stringify(parentValues) });
  // return res.ok ? await res.json() : [];
  void providerId;
  void fieldKey;
  void parentValues;
  return [];
}

async function saveIntegration(
  providerId: string,
  payload: {
    authMethod: string | undefined;
    values: Record<string, string>;
    environmentMapping: string;
    realTimeSync: boolean;
  },
): Promise<boolean> {
  // TODO: replace with a real API call that persists this integration, e.g.
  // const res = await fetch(`/api/integrations/${providerId}`, { method: "POST", body: JSON.stringify(payload) });
  // return res.ok;
  void providerId;
  void payload;
  return true;
}
// --- end wiring points ---

function SecretInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022"}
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

export function ProviderConfigSheet({
  open,
  onOpenChange,
  providerId,
  providerName,
  domainLabel,
  onSaved,
}: ProviderConfigSheetProps) {
  const schema = providerConfigSchemas[providerId];

  const [authMethod, setAuthMethod] = useState<AuthMethodId | undefined>(schema?.authMethods[0]?.id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [resourceOptions, setResourceOptions] = useState<Record<string, StaticOption[]>>({});
  const [loadingField, setLoadingField] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<"idle" | "testing" | "connected" | "error">("idle");
  const [environmentMapping, setEnvironmentMapping] = useState("all");
  const [realTimeSync, setRealTimeSync] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!schema) return null;

  const visibleCredentialFields = schema.credentialFields.filter(
    (field) => !field.authMethods || (authMethod && field.authMethods.includes(authMethod)),
  );

  function setValue(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleTestConnection() {
    setConnectionState("testing");
    const ok = await testProviderConnection(providerId, values);
    setConnectionState(ok ? "connected" : "error");
    const first = schema.resourceFields[0];
    if (ok && first) {
      setLoadingField(first.key);
      const options = await loadResourceOptions(providerId, first.key, values);
      setResourceOptions((prev) => ({ ...prev, [first.key]: options }));
      setLoadingField(null);
    }
  }

  async function handleResourceChange(fieldKey: string, value: string) {
    setValue(fieldKey, value);
    const index = schema.resourceFields.findIndex((f) => f.key === fieldKey);
    const next = schema.resourceFields[index + 1];
    if (next) {
      setLoadingField(next.key);
      const options = await loadResourceOptions(providerId, next.key, { ...values, [fieldKey]: value });
      setResourceOptions((prev) => ({ ...prev, [next.key]: options }));
      setLoadingField(null);
    }
  }

  async function handleSave() {
    setSaving(true);
    const ok = await saveIntegration(providerId, {
      authMethod,
      values,
      environmentMapping,
      realTimeSync,
    });
    setSaving(false);
    if (ok) {
      toast.success(`${providerName} integration saved`);
      onSaved?.();
      onOpenChange(false);
    } else {
      toast.error(`Couldn't save the ${providerName} integration`);
    }
  }

  const isConnected = connectionState === "connected";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="flex-row items-start gap-3 space-y-0 text-left">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted/60">
            <Plug className="size-4" />
          </div>
          <div>
            <SheetTitle>Configure {providerName}</SheetTitle>
            <SheetDescription>{domainLabel}</SheetDescription>
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          <section>
            <h3 className="mb-3 text-sm font-semibold">Connection</h3>
            <div className="space-y-3">
              {schema.endpointFields.map((field) => (
                <div key={field.key}>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">{field.label}</Label>
                  {field.kind === "select" ? (
                    <Select value={values[field.key] ?? ""} onValueChange={(v) => setValue(field.key, v)}>
                      <SelectTrigger>
                        <SelectValue placeholder={field.placeholder ?? "Select..."} />
                      </SelectTrigger>
                      <SelectContent>
                        {field.options?.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      value={values[field.key] ?? ""}
                      onChange={(e) => setValue(field.key, e.target.value)}
                      placeholder={field.placeholder}
                    />
                  )}
                </div>
              ))}
            </div>
          </section>

          {schema.authMethods.length > 0 && (
            <section>
              <h3 className="mb-3 text-sm font-semibold">Authentication</h3>
              {schema.authMethods.length > 1 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {schema.authMethods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setAuthMethod(method.id)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                        authMethod === method.id
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:bg-muted/50",
                      )}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="space-y-3">
                {visibleCredentialFields.map((field) => (
                  <div key={field.key}>
                    <Label className="mb-1.5 block text-xs text-muted-foreground">
                      {field.label}
                      {field.optional ? " (optional)" : ""}
                    </Label>
                    {field.kind === "secret" ? (
                      <SecretInput value={values[field.key] ?? ""} onChange={(v) => setValue(field.key, v)} />
                    ) : (
                      <Input
                        value={values[field.key] ?? ""}
                        onChange={(e) => setValue(field.key, e.target.value)}
                        placeholder={field.placeholder}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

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
              onClick={handleTestConnection}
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

          {schema.resourceFields.length > 0 && (
            <section>
              <h3 className="mb-3 text-sm font-semibold">Resource mapping</h3>
              <div className="space-y-3">
                {schema.resourceFields.map((field, i) => {
                  const priorKey = i > 0 ? schema.resourceFields[i - 1].key : undefined;
                  const isUnlocked = i === 0 ? isConnected : Boolean(priorKey && values[priorKey]);
                  const options = resourceOptions[field.key] ?? [];
                  return (
                    <div key={field.key}>
                      <Label className="mb-1.5 block text-xs text-muted-foreground">{field.label}</Label>
                      <Select
                        value={values[field.key] ?? ""}
                        onValueChange={(v) => handleResourceChange(field.key, v)}
                        disabled={!isUnlocked || loadingField === field.key}
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              !isUnlocked
                                ? "Connect first"
                                : loadingField === field.key
                                  ? "Loading..."
                                  : options.length === 0
                                    ? "No options available"
                                    : `Select ${field.label.toLowerCase()}`
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          {options.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-3 text-sm font-semibold">Environment mapping</h3>
            <Select value={environmentMapping} onValueChange={setEnvironmentMapping}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Map to all environments</SelectItem>
                <SelectItem value="per_branch">Map by branch / environment</SelectItem>
                <SelectItem value="custom">Custom mapping</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold">Sync settings</h3>
            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Real-time sync</p>
                <p className="text-xs text-muted-foreground">Webhook-based event streaming</p>
              </div>
              <Switch checked={realTimeSync} onCheckedChange={setRealTimeSync} />
            </div>
          </section>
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
