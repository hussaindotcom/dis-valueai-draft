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
    <aside className="flex h-full min-h-0 w-[340px] shrink-0 flex-col border-l border-[#303640] bg-[#171b21]">
      <div className="border-b border-[#303640] px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded px-1.5 py-1 text-[11px] text-[#9ba6b4] hover:bg-[#272d36] hover:text-white"
          >
            <ArrowLeft className="size-3.5" /> Back
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close configuration panel"
            className="rounded p-1 text-[#8d97a5] hover:bg-[#272d36] hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded border border-[#3a424d] bg-[#222831] text-[#d9e3ee]">
            <ProviderIcon
              icon={provider.icon}
              logoPath={provider.logoPath}
              logoUrl={provider.logoUrl}
              label={provider.label}
              className="size-5 object-contain"
            />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#f2f5f8]">{provider.label}</h2>
            <p className="truncate text-[10px] text-[#7fa9d5]">{provider.categoryLabel}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-[#858f9d]">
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
