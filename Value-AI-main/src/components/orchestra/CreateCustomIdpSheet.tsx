import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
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
import type { CustomIdpOption, IdpField, IdpFieldKind } from "@/lib/idp-connections";

type DraftField = {
  draftId: string;
  label: string;
  kind: IdpFieldKind;
};

type CreateCustomIdpSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingIds: string[];
  onCreate: (option: CustomIdpOption) => void;
};

const fieldKindLabels: Record<IdpFieldKind, string> = {
  text: "Text",
  secret: "Secret (masked)",
  file: "File upload",
  select: "Selection",
};

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function uniqueSlug(base: string, taken: Set<string>): string {
  const cleanBase = base || "field";
  let candidate = cleanBase;
  let n = 2;
  while (taken.has(candidate)) {
    candidate = `${cleanBase}_${n}`;
    n += 1;
  }
  taken.add(candidate);
  return candidate;
}

let draftCounter = 0;
function nextDraftId() {
  draftCounter += 1;
  return `draft_${draftCounter}`;
}

export function CreateCustomIdpSheet({
  open,
  onOpenChange,
  existingIds,
  onCreate,
}: CreateCustomIdpSheetProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<DraftField[]>([
    { draftId: nextDraftId(), label: "Endpoint URL", kind: "text" },
    { draftId: nextDraftId(), label: "API Key", kind: "secret" },
  ]);

  function addField() {
    setFields((prev) => [...prev, { draftId: nextDraftId(), label: "", kind: "text" }]);
  }

  function updateField(draftId: string, patch: Partial<DraftField>) {
    setFields((prev) => prev.map((f) => (f.draftId === draftId ? { ...f, ...patch } : f)));
  }

  function removeField(draftId: string) {
    setFields((prev) => prev.filter((f) => f.draftId !== draftId));
  }

  function reset() {
    setName("");
    setDescription("");
    setFields([
      { draftId: nextDraftId(), label: "Endpoint URL", kind: "text" },
      { draftId: nextDraftId(), label: "API Key", kind: "secret" },
    ]);
  }

  const labeledFields = fields.filter((f) => f.label.trim().length > 0);
  const canSave = name.trim().length > 0 && labeledFields.length > 0;

  function handleSave() {
    if (!canSave) return;

    const takenIds = new Set(existingIds);
    const id = uniqueSlug(slugify(name), takenIds);

    const takenKeys = new Set<string>();
    const resolvedFields: IdpField[] = labeledFields.map((f) => ({
      key: uniqueSlug(slugify(f.label), takenKeys),
      label: f.label.trim(),
      kind: f.kind,
    }));

    onCreate({
      id,
      name: name.trim(),
      description: description.trim() || "Custom IDP connection defined by your team.",
      fields: resolvedFields,
    });

    reset();
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle>Create Custom IDP</SheetTitle>
          <SheetDescription>
            Define your own platform connection: name it and list the fields it needs.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          <section className="space-y-3">
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">IDP Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Internal Platform Console"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">
                Description (optional)
              </Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this platform do?"
              />
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Required fields</h3>
              <Button type="button" variant="outline" size="sm" onClick={addField}>
                <Plus className="size-3.5" /> Add field
              </Button>
            </div>
            <div className="space-y-3">
              {fields.map((field) => (
                <div key={field.draftId} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label className="mb-1.5 block text-xs text-muted-foreground">
                      Field label
                    </Label>
                    <Input
                      value={field.label}
                      onChange={(e) => updateField(field.draftId, { label: e.target.value })}
                      placeholder="e.g. Workspace ID"
                    />
                  </div>
                  <div className="w-36">
                    <Label className="mb-1.5 block text-xs text-muted-foreground">Type</Label>
                    <Select
                      value={field.kind}
                      onValueChange={(v) => updateField(field.draftId, { kind: v as IdpFieldKind })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(fieldKindLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => removeField(field.draftId)}
                    aria-label="Remove field"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
              {fields.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Add at least one field so there's something to configure when connecting.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 flex gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => {
              reset();
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button type="button" className="flex-1" disabled={!canSave} onClick={handleSave}>
            Save IDP
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
