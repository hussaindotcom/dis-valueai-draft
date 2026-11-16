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
  boundInputIds = [],
  bindingOptions = [],
  initialBindings = {},
}: {
  provider: ProviderNodeDefinition;
  initialValues?: WorkflowNodeConfiguration;
  editing: boolean;
  onBack: () => void;
  onCancel: () => void;
  onSubmit: (
    values: WorkflowNodeConfiguration,
    bindings: Record<string, { sourceNode: string; sourcePath: string }>,
  ) => void;
  onDelete?: () => void;
  onClose: () => void;
  boundInputIds?: string[];
  bindingOptions?: Array<{ sourceNode: string; sourcePath: string; label: string; type?: string }>;
  initialBindings?: Record<string, { sourceNode: string; sourcePath: string }>;
}) {
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={`${provider.label} configuration`}
      className="configuration-glass flex max-h-[min(760px,calc(100vh-7rem))] w-[min(620px,calc(100vw-2rem))] min-h-0 flex-col overflow-hidden rounded-3xl"
    >
      <div className="border-b border-white/45 px-5 py-4">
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
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/60 bg-white/35 text-foreground shadow-[inset_0_1px_0_white,0_8px_20px_rgba(15,23,42,.08)]">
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
        boundInputIds={boundInputIds}
        bindingOptions={bindingOptions}
        initialBindings={initialBindings}
        {...(initialValues ? { initialValues } : {})}
        {...(onDelete ? { onDelete } : {})}
      />
    </section>
  );
}
