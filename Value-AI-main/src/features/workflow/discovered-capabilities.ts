import type { DiscoveredCapability } from "@/lib/platform-api";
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

const planeMapping: Record<DiscoveredCapability["plane"], WorkflowPlane> = {
  developer: "Dev Plane",
  integration: "Integration Plane",
  resource: "Resource Plane",
  security: "Security Plane",
  observability: "Observability Plane",
};

const branchMapping: Record<DiscoveredCapability["plane"], string> = {
  developer: "dev-plane",
  integration: "integration-plane",
  resource: "resource-plane",
  security: "security-plane",
  observability: "observability-plane",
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
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value;
  }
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

function parameterFromSchema(
  id: string,
  rawSchema: unknown,
  required: boolean,
): ParameterDefinition {
  const schema =
    typeof rawSchema === "object" && rawSchema !== null
      ? (rawSchema as Record<string, unknown>)
      : {};
  const schemaType = Array.isArray(schema["type"])
    ? (schema["type"] as unknown[]).find((value) => value !== "null")
    : schema["type"];
  const options = optionsFromSchema(schema);
  const type: ParameterDefinition["type"] = options
    ? "select"
    : schemaType === "boolean"
      ? "boolean"
      : schemaType === "integer" || schemaType === "number"
        ? "number"
        : schemaType === "object"
          ? "key-value"
          : schemaType === "array"
            ? "multi-select"
            : schema["format"] === "uri" || schema["format"] === "url"
              ? "url"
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
  };
}

function runtimeKind(capability: DiscoveredCapability) {
  if (capability.kind === "monitor") return "monitor" as const;
  if (capability.kind === "policy") return "policy" as const;
  if (capability.kind === "trigger") return "trigger" as const;
  return "action" as const;
}

function discoveredProvider(capability: DiscoveredCapability): ProviderNodeDefinition {
  const properties =
    typeof capability.input_schema["properties"] === "object" &&
    capability.input_schema["properties"] !== null
      ? (capability.input_schema["properties"] as Record<string, unknown>)
      : {};
  const required = new Set(
    Array.isArray(capability.input_schema["required"])
      ? capability.input_schema["required"].filter(
          (value): value is string => typeof value === "string",
        )
      : [],
  );
  const inputPorts = capability.ports.inputs?.map((port) => port.semanticType) ?? [];
  const outputPorts = capability.ports.outputs?.map((port) => port.semanticType) ?? [];
  const outputProperties =
    typeof capability.output_schema["properties"] === "object" &&
    capability.output_schema["properties"] !== null
      ? Object.keys(capability.output_schema["properties"] as Record<string, unknown>)
      : [];
  const keywords = Array.isArray(capability.ui_hints.keywords)
    ? capability.ui_hints.keywords.filter((value): value is string => typeof value === "string")
    : [];

  return {
    id: `discovered:${capability.connection_id}:${capability.capability_id}:${capability.version}`,
    label: capability.title,
    categoryId: `valueops_discovered_${capability.connection_id}_${capability.capability_level}_${capability.domain}_${capability.category}`,
    categoryLabel: `${labelFromIdentifier(capability.domain)} · ${labelFromIdentifier(capability.category)}`,
    plane: planeMapping[capability.plane],
    description: capability.description,
    icon: typeof capability.ui_hints.icon === "string" ? capability.ui_hints.icon : "Workflow",
    keywords: [
      "valueops",
      "discovered",
      capability.capability_id,
      capability.canonical_operation,
      capability.lifecycle,
      capability.availability,
      ...keywords,
    ],
    nodeType: `orchestra.discovered.${capability.capability_id}.${capability.version}`,
    parameters: [
      nodeName,
      ...Object.entries(properties).map(([id, schema]) =>
        parameterFromSchema(id, schema, required.has(id)),
      ),
    ],
    inputs: inputPorts.length ? inputPorts : Object.keys(properties),
    outputs: outputPorts.length ? outputPorts : outputProperties,
    discovered: true,
    lifecycle: capability.lifecycle,
    availability: capability.availability,
    availabilityReason: capability.availability_reason,
    policyStatus: capability.policy_status,
    capabilityVersion: capability.version,
    schemaDigest: capability.schema_digest,
    ...(capability.enabled && capability.execution.enabled
      ? {
          runtime: {
            executor: "capability" as const,
            kind: runtimeKind(capability),
            provider: "valueops" as const,
            connectionId: capability.connection_id,
            capabilityId: capability.capability_id,
            capabilityVersion: capability.version,
          },
        }
      : {}),
  };
}

export function mergeDiscoveredCapabilities(
  baseCatalog: CatalogBranch[],
  capabilities: DiscoveredCapability[],
): CatalogBranch[] {
  const orderedCapabilities = [...capabilities].sort((left, right) =>
    [
      left.plane,
      left.provider_instance_id,
      left.capability_level,
      left.domain,
      left.category,
      left.capability_id,
      left.version,
    ]
      .join(":")
      .localeCompare(
        [
          right.plane,
          right.provider_instance_id,
          right.capability_level,
          right.domain,
          right.category,
          right.capability_id,
          right.version,
        ].join(":"),
      ),
  );
  const providers = orderedCapabilities.map(discoveredProvider);
  registerDiscoveredProviders(providers);

  return baseCatalog.map((branch) => {
    const plane = (
      Object.entries(branchMapping) as Array<[DiscoveredCapability["plane"], string]>
    ).find(([, branchId]) => branchId === branch.id)?.[0];
    if (!plane) return branch;

    const planeCapabilities = orderedCapabilities.filter((item) => item.plane === plane);
    const connectionIds = [...new Set(planeCapabilities.map((item) => item.connection_id))];
    const connectionBranches = connectionIds.map((connectionId) => {
      const connectionCapabilities = planeCapabilities.filter(
        (item) => item.connection_id === connectionId,
      );
      const firstCapability = connectionCapabilities[0]!;
      const levels = [...new Set(connectionCapabilities.map((item) => item.capability_level))];
      return {
        id: `valueops-${connectionId}`,
        label: firstCapability.provider_display_name,
        icon: "Workflow",
        children: levels.map((level) => {
          const levelCapabilities = connectionCapabilities.filter(
            (item) => item.capability_level === level,
          );
          const categoryIds = [
            ...new Set(levelCapabilities.map((item) => `${item.domain}:${item.category}`)),
          ];
          return {
            id: `valueops-${connectionId}-${level}`,
            label: labelFromIdentifier(level),
            icon: level === "agentic" ? "Bot" : "Activity",
            categories: categoryIds.map((categoryKey) => {
              const [domain = "unknown", category = "other"] = categoryKey.split(":");
              const matching = levelCapabilities.filter(
                (item) => item.domain === domain && item.category === category,
              );
              const matchingIds = new Set(
                matching.map(
                  (item) =>
                    `discovered:${item.connection_id}:${item.capability_id}:${item.version}`,
                ),
              );
              return {
                id: `valueops-${connectionId}-${level}-${domain}-${category}`,
                label: `${labelFromIdentifier(domain)} · ${labelFromIdentifier(category)}`,
                description: `${labelFromIdentifier(level)} capabilities from ${firstCapability.provider_display_name}.`,
                icon: matching[0]?.ui_hints.icon ?? "Workflow",
                keywords: ["valueops", level, domain, category],
                plane: planeMapping[plane],
                providers: providers.filter((provider) => matchingIds.has(provider.id)),
              };
            }),
          };
        }),
      };
    });

    if (!connectionBranches.length) return branch;
    return {
      ...branch,
      children: [...(branch.children ?? []), ...connectionBranches],
    };
  });
}
