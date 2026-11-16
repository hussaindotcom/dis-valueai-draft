import { Controller, useForm } from "react-hook-form";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  defaultConfiguration,
  keyValueToText,
  sanitizeConfiguration,
  validateParameter,
} from "./parameter-utils";
import type {
  ParameterDefinition,
  ProviderNodeDefinition,
  WorkflowConfigurationValue,
  WorkflowNodeConfiguration,
} from "./types";
import { WorkflowIcon } from "./workflow-icons";

function textValue(value: WorkflowConfigurationValue | undefined) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function ParameterFieldRenderer({
  parameter,
  control,
  bound,
}: {
  parameter: ParameterDefinition;
  control: ReturnType<typeof useForm<WorkflowNodeConfiguration>>["control"];
  bound: boolean;
}) {
  return (
    <Controller
      name={parameter.id}
      control={control}
      rules={{ validate: (value) => bound || validateParameter(parameter, value) }}
      render={({ field, fieldState }) => (
        <div className="space-y-1.5">
          <label
            htmlFor={`parameter-${parameter.id}`}
            className="flex items-center gap-1.5 text-[11px] font-medium text-foreground"
          >
            <WorkflowIcon name={parameter.icon} className="size-3.5 text-primary" />
            {parameter.label}
            {parameter.required ? <span className="text-destructive">*</span> : null}
            {bound ? <span className="text-primary">Provided by upstream step</span> : null}
          </label>

          {parameter.type === "textarea" ||
          parameter.type === "json-object" ||
          parameter.type === "json-array" ? (
            <Textarea
              id={`parameter-${parameter.id}`}
              value={
                (parameter.type === "json-object" &&
                  field.value &&
                  typeof field.value === "object" &&
                  !Array.isArray(field.value)) ||
                (parameter.type === "json-array" && Array.isArray(field.value))
                  ? JSON.stringify(field.value, null, 2)
                  : textValue(field.value)
              }
              onChange={field.onChange}
              onBlur={field.onBlur}
              disabled={bound}
              placeholder={
                parameter.type === "json-object"
                  ? '{"name":"uat_1.01","target":{"hash":"<commit-sha>"}}'
                  : parameter.type === "json-array"
                    ? '["item-1", "item-2"]'
                    : parameter.placeholder
              }
              className="min-h-20 resize-y rounded-xl border-white/60 bg-white/25 text-xs shadow-[inset_0_1px_0_white] backdrop-blur-md"
            />
          ) : parameter.type === "boolean" ? (
            <div className="flex h-9 items-center justify-between rounded-xl border border-white/60 bg-white/25 px-3 shadow-[inset_0_1px_0_white]">
              <span className="text-[11px] text-muted-foreground">
                {field.value ? "Enabled" : "Disabled"}
              </span>
              <Switch
                checked={field.value === true}
                onCheckedChange={field.onChange}
                disabled={bound}
              />
            </div>
          ) : parameter.type === "select" || parameter.type === "environment" ? (
            <select
              id={`parameter-${parameter.id}`}
              value={textValue(field.value)}
              disabled={bound}
              onChange={field.onChange}
              onBlur={field.onBlur}
              className="flex h-9 w-full rounded-xl border border-white/60 bg-white/40 px-2.5 text-xs text-foreground shadow-[inset_0_1px_0_white] outline-none focus:border-primary"
            >
              <option value="">Select {parameter.label.toLowerCase()}</option>
              {parameter.options?.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          ) : parameter.type === "multi-select" ? (
            <select
              id={`parameter-${parameter.id}`}
              multiple
              disabled={bound}
              value={Array.isArray(field.value) ? field.value : []}
              onChange={(event) =>
                field.onChange(
                  Array.from(event.currentTarget.selectedOptions, (item) => item.value),
                )
              }
              onBlur={field.onBlur}
              className="min-h-20 w-full rounded-xl border border-white/60 bg-white/40 px-2.5 py-2 text-xs text-foreground shadow-[inset_0_1px_0_white] outline-none focus:border-primary"
            >
              {parameter.options?.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          ) : parameter.type === "key-value" ? (
            <Textarea
              id={`parameter-${parameter.id}`}
              value={keyValueToText(field.value)}
              disabled={bound}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              placeholder="KEY=value"
              className="min-h-20 resize-y rounded-xl border-white/60 bg-white/25 mono text-[11px] shadow-[inset_0_1px_0_white]"
            />
          ) : (
            <Input
              id={`parameter-${parameter.id}`}
              type={
                parameter.type === "secret-reference" || parameter.type === "secret"
                  ? "password"
                  : parameter.type === "number"
                    ? "number"
                    : parameter.type === "url"
                      ? "url"
                      : "text"
              }
              value={textValue(field.value)}
              disabled={bound}
              onChange={(event) =>
                field.onChange(
                  parameter.type === "number" ? event.target.valueAsNumber : event.target.value,
                )
              }
              onBlur={field.onBlur}
              placeholder={bound ? "Provided by upstream step" : parameter.placeholder}
              autoComplete={
                parameter.type.includes("reference") || parameter.type === "secret"
                  ? "off"
                  : undefined
              }
              className={cn(
                "h-9 rounded-xl border-white/60 bg-white/25 text-xs shadow-[inset_0_1px_0_white] backdrop-blur-md",
                fieldState.error && "border-destructive",
              )}
            />
          )}

          {fieldState.error ? (
            <p className="text-[10px] text-destructive">{fieldState.error.message}</p>
          ) : parameter.description ? (
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              {parameter.description}
            </p>
          ) : null}
        </div>
      )}
    />
  );
}

export function ParameterForm({
  provider,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
  boundInputIds = [],
  bindingOptions = [],
  initialBindings = {},
}: {
  provider: ProviderNodeDefinition;
  initialValues?: WorkflowNodeConfiguration;
  submitLabel: string;
  onSubmit: (
    values: WorkflowNodeConfiguration,
    bindings: Record<string, { sourceNode: string; sourcePath: string }>,
  ) => void;
  onCancel: () => void;
  onDelete?: () => void;
  boundInputIds?: string[];
  bindingOptions?: Array<{ sourceNode: string; sourcePath: string; label: string; type?: string }>;
  initialBindings?: Record<string, { sourceNode: string; sourcePath: string }>;
}) {
  const [bindings, setBindings] = useState(initialBindings);
  const form = useForm<WorkflowNodeConfiguration>({
    mode: "onChange",
    defaultValues: { ...defaultConfiguration(provider), ...initialValues },
  });
  useEffect(() => {
    void form.trigger();
  }, [bindings, form]);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={form.handleSubmit((values) =>
        onSubmit(sanitizeConfiguration(provider, values), bindings),
      )}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {provider.parameters.map((parameter) => {
          const options = provider.inputs.includes(parameter.id)
            ? bindingOptions.filter((option) => {
                if (!option.type) return true;
                if (parameter.type === "number")
                  return option.type === "number" || option.type === "integer";
                if (parameter.type === "json-array" || parameter.type === "multi-select")
                  return option.type === "array";
                if (parameter.type === "json-object" || parameter.type === "key-value")
                  return option.type === "object";
                if (parameter.type === "boolean") return option.type === "boolean";
                return option.type === "string";
              })
            : [];
          const selected = bindings[parameter.id];
          return (
            <div key={parameter.id} className="space-y-2">
              {options.length ? (
                <select
                  aria-label={`Source for ${parameter.label}`}
                  value={selected ? JSON.stringify(selected) : ""}
                  onChange={(event) => {
                    const next = { ...bindings };
                    if (event.target.value)
                      next[parameter.id] = JSON.parse(event.target.value) as {
                        sourceNode: string;
                        sourcePath: string;
                      };
                    else delete next[parameter.id];
                    setBindings(next);
                  }}
                  className="w-full rounded-xl border border-white/60 bg-white/40 px-2.5 py-2 text-xs text-foreground"
                >
                  <option value="">Enter {parameter.label.toLowerCase()} manually</option>
                  {options.map((option) => (
                    <option
                      key={`${option.sourceNode}:${option.sourcePath}`}
                      value={JSON.stringify({
                        sourceNode: option.sourceNode,
                        sourcePath: option.sourcePath,
                      })}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : null}
              <ParameterFieldRenderer
                parameter={parameter}
                control={form.control}
                bound={Boolean(selected) || boundInputIds.includes(parameter.id)}
              />
            </div>
          );
        })}
      </div>
      <div className="space-y-2 border-t border-white/45 bg-white/10 p-4">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="flex-1 border-border bg-transparent text-foreground/75 shadow-none hover:bg-accent hover:text-foreground"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!form.formState.isValid || form.formState.isSubmitting}
            className="flex-[1.5] bg-primary text-primary-foreground shadow-none hover:bg-primary/90"
          >
            {submitLabel}
          </Button>
        </div>
        {onDelete ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDelete}
            className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            Delete Node
          </Button>
        ) : null}
      </div>
    </form>
  );
}
