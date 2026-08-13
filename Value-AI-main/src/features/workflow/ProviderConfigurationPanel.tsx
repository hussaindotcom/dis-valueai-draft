import { ArrowLeft, X } from "lucide-react";

import { ParameterForm } from "./ParameterForm";
import { ProviderIcon } from "./ProviderIcon";
import type { ProviderNodeDefinition, WorkflowNodeConfiguration } from "./types";

export function ProviderConfigurationPanel({
  provider,
  initialValues,
  editing,
  onBack,
  onCancel,
  onSubmit,
  onDelete,
  onClose,
}: {
  provider: ProviderNodeDefinition;
  initialValues?: WorkflowNodeConfiguration;
  editing: boolean;
  onBack: () => void;
  onCancel: () => void;
  onSubmit: (values: WorkflowNodeConfiguration) => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  return (
    <aside className="flex h-full min-h-0 w-[340px] shrink-0 flex-col border-l border-border bg-surface">
      <div className="border-b border-border px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded px-1.5 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Back
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close configuration panel"
            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded border border-border bg-muted text-foreground">
            <ProviderIcon
              icon={provider.icon}
              logoPath={provider.logoPath}
              logoUrl={provider.logoUrl}
              label={provider.label}
              className="size-5 object-contain"
            />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">{provider.label}</h2>
            <p className="truncate text-[10px] text-primary">{provider.categoryLabel}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          {editing
            ? "Update this configured workflow node."
            : "Configure this node before adding it to the canvas."}
        </p>
      </div>
      <ParameterForm
        provider={provider}
        submitLabel={editing ? "Save Changes" : "Save & Add Node"}
        onSubmit={onSubmit}
        onCancel={onCancel}
        {...(initialValues ? { initialValues } : {})}
        {...(onDelete ? { onDelete } : {})}
      />
    </aside>
  );
}
