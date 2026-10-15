import type {
  ParameterDefinition,
  ProviderNodeDefinition,
  WorkflowConfigurationValue,
  WorkflowNodeConfiguration,
} from "./types";

const rawSecretKey =
  /(?:password|private[_-]?key|api[_-]?key|access[_-]?token|auth[_-]?token|secret)$/i;
const referencePattern = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{2,127}$/;

export function isEmptyValue(value: WorkflowConfigurationValue | undefined) {
  if (value === undefined || value === null || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}

export function validateParameter(
  parameter: ParameterDefinition,
  value: WorkflowConfigurationValue | undefined,
) {
  if (parameter.required && isEmptyValue(value)) return `${parameter.label} is required.`;
  if (isEmptyValue(value)) return true;

  if (parameter.type === "json-object") {
    if (typeof value === "object" && !Array.isArray(value)) return true;
    if (typeof value !== "string") return `${parameter.label} must be a JSON object.`;
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return true;
    } catch {
      // Report one clear validation error for malformed JSON and non-object values.
    }
    return `${parameter.label} must be a valid JSON object.`;
  }

  if (parameter.type === "json-array") {
    if (Array.isArray(value)) return true;
    if (typeof value !== "string") return `${parameter.label} must be a JSON array.`;
    try {
      if (Array.isArray(JSON.parse(value))) return true;
    } catch {
      // Report one clear validation error for malformed JSON and non-array values.
    }
    return `${parameter.label} must be a valid JSON array.`;
  }

  if (parameter.type === "url") {
    if (typeof value !== "string") return `Enter a valid ${parameter.label.toLowerCase()}.`;
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Unsupported protocol");
    } catch {
      return `${parameter.label} must be a valid HTTP or HTTPS URL.`;
    }
  }

  if (parameter.type === "number" && (typeof value !== "number" || !Number.isFinite(value))) {
    return `${parameter.label} must be a valid number.`;
  }

  if (
    (parameter.type === "credential-reference" || parameter.type === "secret-reference") &&
    (typeof value !== "string" || !referencePattern.test(value))
  ) {
    return `${parameter.label} must be a valid reference identifier.`;
  }

  if (parameter.type === "select" && parameter.options?.length) {
    if (!parameter.options.some((item) => item.value === value)) {
      return `Select a valid ${parameter.label.toLowerCase()}.`;
    }
  }

  return true;
}

export function defaultConfiguration(provider: ProviderNodeDefinition) {
  return provider.parameters.reduce<WorkflowNodeConfiguration>((values, parameter) => {
    if (parameter.defaultValue !== undefined) values[parameter.id] = parameter.defaultValue;
    else if (parameter.type === "boolean") values[parameter.id] = false;
    else if (parameter.type === "multi-select" || parameter.type === "json-array")
      values[parameter.id] = [];
    else if (parameter.type === "key-value") values[parameter.id] = {};
    else values[parameter.id] = "";
    return values;
  }, {});
}

export function sanitizeConfiguration(
  provider: ProviderNodeDefinition,
  values: WorkflowNodeConfiguration,
) {
  const allowedParameters = new Map(
    provider.parameters.map((parameter) => [parameter.id, parameter]),
  );
  return Object.entries(values).reduce<WorkflowNodeConfiguration>((sanitized, [key, value]) => {
    const parameter = allowedParameters.get(key);
    if (!parameter || (rawSecretKey.test(key) && parameter.type !== "secret")) return sanitized;
    sanitized[key] =
      parameter.type === "key-value" && typeof value === "string" ? textToKeyValue(value) : value;
    return sanitized;
  }, {});
}

export function validateProviderConfiguration(
  provider: ProviderNodeDefinition,
  config: WorkflowNodeConfiguration,
  boundInputs: ReadonlySet<string> = new Set(),
) {
  const fieldErrors: Record<string, string> = {};
  for (const parameter of provider.parameters) {
    if (boundInputs.has(parameter.id)) continue;
    const result = validateParameter(parameter, config[parameter.id]);
    if (result !== true) fieldErrors[parameter.id] = result;
  }
  return fieldErrors;
}

export function keyValueToText(value: WorkflowConfigurationValue | undefined) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  return Object.entries(value)
    .map(([key, entry]) => `${key}=${entry}`)
    .join("\n");
}

export function textToKeyValue(value: string) {
  return value.split("\n").reduce<Record<string, string>>((result, line) => {
    const separator = line.indexOf("=");
    if (separator > 0) result[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
    return result;
  }, {});
}
