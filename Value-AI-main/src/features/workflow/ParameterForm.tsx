import { Controller, useForm } from "react-hook-form";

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
}: {
  parameter: ParameterDefinition;
  control: ReturnType<typeof useForm<WorkflowNodeConfiguration>>["control"];
}) {
  return (
    <Controller
      name={parameter.id}
      control={control}
      rules={{ validate: (value) => validateParameter(parameter, value) }}
      render={({ field, fieldState }) => (
        <div className="space-y-1.5">
          <label
            htmlFor={`parameter-${parameter.id}`}
            className="flex items-center gap-1.5 text-[11px] font-medium text-foreground"
          >
            <WorkflowIcon name={parameter.icon} className="size-3.5 text-primary" />
            {parameter.label}
            {parameter.required ? <span className="text-destructive">*</span> : null}
          </label>

          {parameter.type === "textarea" ? (
            <Textarea
              id={`parameter-${parameter.id}`}
              value={textValue(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={parameter.placeholder}
              className="min-h-20 resize-y border-border bg-background text-xs shadow-none"
            />
          ) : parameter.type === "boolean" ? (
            <div className="flex h-9 items-center justify-between rounded border border-border bg-background px-3">
              <span className="text-[11px] text-muted-foreground">
                {field.value ? "Enabled" : "Disabled"}
              </span>
              <Switch checked={field.value === true} onCheckedChange={field.onChange} />
            </div>
          ) : parameter.type === "select" || parameter.type === "environment" ? (
            <select
              id={`parameter-${parameter.id}`}
              value={textValue(field.value)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              className="flex h-9 w-full rounded border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary"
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
              value={Array.isArray(field.value) ? field.value : []}
              onChange={(event) =>
                field.onChange(
                  Array.from(event.currentTarget.selectedOptions, (item) => item.value),
                )
              }
              onBlur={field.onBlur}
              className="min-h-20 w-full rounded border border-border bg-background px-2.5 py-2 text-xs text-foreground outline-none focus:border-primary"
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
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              placeholder="KEY=value"
              className="min-h-20 resize-y border-border bg-background mono text-[11px] shadow-none"
            />
          ) : (
            <Input
              id={`parameter-${parameter.id}`}
              type={
                parameter.type === "secret-reference"
                  ? "password"
                  : parameter.type === "number"
                    ? "number"
                    : parameter.type === "url"
                      ? "url"
                      : "text"
              }
              value={textValue(field.value)}
              onChange={(event) =>
                field.onChange(
                  parameter.type === "number" ? event.target.valueAsNumber : event.target.value,
                )
              }
              onBlur={field.onBlur}
              placeholder={parameter.placeholder}
              autoComplete={parameter.type.includes("reference") ? "off" : undefined}
              className={cn(
                "h-9 border-border bg-background text-xs shadow-none",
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
}: {
  provider: ProviderNodeDefinition;
  initialValues?: WorkflowNodeConfiguration;
  submitLabel: string;
  onSubmit: (values: WorkflowNodeConfiguration) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const form = useForm<WorkflowNodeConfiguration>({
    mode: "onChange",
    defaultValues: { ...defaultConfiguration(provider), ...initialValues },
  });

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={form.handleSubmit((values) => onSubmit(sanitizeConfiguration(provider, values)))}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {provider.parameters.map((parameter) => (
          <ParameterFieldRenderer key={parameter.id} parameter={parameter} control={form.control} />
        ))}
      </div>
      <div className="space-y-2 border-t border-border p-3">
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
