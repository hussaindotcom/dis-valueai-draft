import type { EffectiveCapability } from "@/lib/platform-api";
import { registerDiscoveredProviders } from "./catalog";
import type {
  CatalogBranch,
  OrchestratorCategoryDefinition,
  ParameterDefinition,
  ParameterOption,
  ProviderNodeDefinition,
  WorkflowConfigurationValue,
  WorkflowPlane,
} from "./types";

const planeMapping: Record<EffectiveCapability["plane"], WorkflowPlane> = {
  developer: "Dev Plane",
  integration: "Integration Plane",
  resource: "Resource Plane",
  security: "Security Plane",
  observability: "Observability Plane",
  "release-management": "Integration Plane",
};
const branchMapping: Record<EffectiveCapability["plane"], string> = {
  developer: "dev-plane",
  integration: "integration-plane",
  resource: "resource-plane",
  security: "security-plane",
  observability: "observability-plane",
  "release-management": "integration-plane",
};
const nodeName: ParameterDefinition = {
  id: "nodeName",
  label: "Node name",
  type: "text",
  icon: "Tag",
  required: true,
  placeholder: "A clear workflow step name",
  description: "Displayed on the workflow canvas.",
};

function labelFromIdentifier(value: string) {
  return value
    .split(/[-_.]/)
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function optionsFromSchema(schema: Record<string, unknown>): ParameterOption[] | undefined {
  const values = Array.isArray(schema["enum"]) ? schema["enum"] : undefined;
  if (!values?.every((value) => typeof value === "string")) return undefined;
  return values.map((value) => ({ label: labelFromIdentifier(value), value }));
}

function defaultValue(value: unknown): WorkflowConfigurationValue | undefined {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return value;
  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  ) {
    return value as Record<string, string>;
  }
  return undefined;
}

function parameterFromSchema(id: string, rawSchema: unknown, required: boolean) {
  const schema =
    typeof rawSchema === "object" && rawSchema !== null
      ? (rawSchema as Record<string, unknown>)
      : {};
  const schemaType = Array.isArray(schema["type"])
    ? (schema["type"] as unknown[]).find((value) => value !== "null")
    : schema["type"];
  const itemSchema =
    typeof schema["items"] === "object" && schema["items"] !== null
      ? (schema["items"] as Record<string, unknown>)
      : {};
  const options =
    schemaType === "array" ? optionsFromSchema(itemSchema) : optionsFromSchema(schema);
  const type: ParameterDefinition["type"] =
    schemaType === "array"
      ? options?.length
        ? "multi-select"
        : "json-array"
      : options
        ? "select"
        : schemaType === "boolean"
          ? "boolean"
          : schemaType === "integer" || schemaType === "number"
            ? "number"
            : schemaType === "object"
              ? id.toLowerCase() === "body"
                ? "json-object"
                : "key-value"
              : "text";
  const configuredDefault = defaultValue(schema["default"]);
  return {
    id,
    label: typeof schema["title"] === "string" ? schema["title"] : labelFromIdentifier(id),
    type,
    icon: type === "boolean" ? "ToggleLeft" : type === "number" ? "Hash" : "Braces",
    required,
    ...(typeof schema["description"] === "string" ? { description: schema["description"] } : {}),
    ...(configuredDefault !== undefined ? { defaultValue: configuredDefault } : {}),
    ...(options ? { options } : {}),
  } satisfies ParameterDefinition;
}

function outputFields(schema: Record<string, unknown>): Record<string, string> {
  const fields: Record<string, string> = {};
  const definitions = schema["$defs"] as Record<string, unknown> | undefined;
  const visit = (raw: unknown, path: string, seen: Set<string>) => {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return;
    const field = raw as Record<string, unknown>;
    const ref = field["$ref"];
    if (typeof ref === "string" && ref.startsWith("#/$defs/") && !seen.has(ref)) {
      visit(definitions?.[ref.slice(8)], path, new Set([...seen, ref]));
    }
    for (const option of ["anyOf", "oneOf", "allOf"]) {
      if (Array.isArray(field[option])) {
        for (const variant of field[option]) visit(variant, path, seen);
      }
    }
    const properties = field["properties"];
    if (typeof properties === "object" && properties !== null && !Array.isArray(properties)) {
      for (const [name, child] of Object.entries(properties)) {
        visit(child, path ? `${path}.${name}` : name, seen);
      }
    } else if (path && typeof field["type"] === "string" && field["type"] !== "null") {
      fields[path] = field["type"];
    }
  };
  visit(schema, "", new Set());
  return fields;
}

function effectiveProvider(capability: EffectiveCapability): ProviderNodeDefinition {
  const properties =
    typeof capability.inputSchema["properties"] === "object" &&
    capability.inputSchema["properties"] !== null
      ? (capability.inputSchema["properties"] as Record<string, unknown>)
      : {};
  const required = new Set(
    Array.isArray(capability.inputSchema["required"])
      ? capability.inputSchema["required"].filter(
          (value): value is string => typeof value === "string",
        )
      : [],
  );
  const outputTypes = outputFields(capability.outputSchema);
  const outputs = Object.keys(outputTypes);
  const keywords = Array.isArray(capability.uiHints.keywords)
    ? capability.uiHints.keywords.filter((value): value is string => typeof value === "string")
    : [];
  return {
    id: `effective:${capability.adapter}:${capability.capabilityId}:${capability.version}:${capability.digest}`,
    label: capability.title,
    categoryId: `effective_${capability.plane}_${capability.adapter}`,
    categoryLabel: `${labelFromIdentifier(capability.adapter)} (${labelFromIdentifier(capability.plane)})`,
    plane: planeMapping[capability.plane],
    description: capability.description,
    icon: typeof capability.uiHints.icon === "string" ? capability.uiHints.icon : "Workflow",
    keywords: [
      capability.adapter,
      capability.capabilityId,
      capability.lifecycle,
      capability.riskLevel,
      ...keywords,
    ],
    nodeType: `orchestra.effective.${capability.capabilityId}.${capability.version}.${capability.digest}`,
    parameters: [
      nodeName,
      ...Object.entries(properties).map(([id, schema]) =>
        parameterFromSchema(id, schema, required.has(id)),
      ),
    ],
    inputs: Object.keys(properties),
    outputs,
    outputTypes,
    discovered: true,
    lifecycle: capability.lifecycle === "active" ? "stable" : capability.lifecycle,
    availability: capability.availability,
    availabilityReason: "Published, synchronized, and authorized for this environment.",
    policyStatus: "enabled",
    capabilityVersion: capability.version,
    schemaDigest: capability.digest,
    capabilityDigest: capability.digest,
    riskLevel: capability.riskLevel,
    approvalRequired: capability.approvalRequired,
    runtime: {
      executor: "capability",
      kind: capability.operationType === "read" ? "monitor" : "action",
      provider: "valueops",
      connectionId: "valueops-default",
      capabilityId: capability.capabilityId,
      capabilityVersion: capability.version,
      capabilityDigest: capability.digest,
    },
  };
}

export function mergeDiscoveredCapabilities(
  baseCatalog: CatalogBranch[],
  capabilities: EffectiveCapability[],
): CatalogBranch[] {
  const ordered = [...capabilities].sort((left, right) =>
    `${left.plane}:${left.adapter}:${left.capabilityId}:${left.version}`.localeCompare(
      `${right.plane}:${right.adapter}:${right.capabilityId}:${right.version}`,
    ),
  );
  const providers = ordered.map(effectiveProvider);
  registerDiscoveredProviders(providers);
  return baseCatalog.map((branch) => {
    const matching = ordered.filter((item) => branchMapping[item.plane] === branch.id);
    if (!matching.length) return branch;
    const adapterBranches = [...new Set(matching.map((item) => item.adapter))].map((adapter) => {
      const adapterCapabilities = matching.filter((item) => item.adapter === adapter);
      const ids = new Set(
        adapterCapabilities.map(
          (item) => `effective:${item.adapter}:${item.capabilityId}:${item.version}:${item.digest}`,
        ),
      );
      const category: OrchestratorCategoryDefinition = {
        id: `effective-${adapter}-${branch.id}`,
        label: `${labelFromIdentifier(adapter)} capabilities`,
        description: `Approved and catalog-synchronized ${labelFromIdentifier(adapter)} capabilities.`,
        icon: "Workflow",
        keywords: [adapter, "effective", "published"],
        plane: planeMapping[adapterCapabilities[0]!.plane],
        providers: providers.filter((provider) => ids.has(provider.id)),
      };
      return {
        id: `effective-${adapter}-${branch.id}`,
        label: labelFromIdentifier(adapter),
        icon: "Workflow",
        categories: [category],
      };
    });
    return { ...branch, children: [...(branch.children ?? []), ...adapterBranches] };
  });
}
