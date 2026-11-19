export type IdpFieldKind = "text" | "secret" | "file" | "select";

export type IdpField = {
  key: string;
  label: string;
  kind: IdpFieldKind;
  placeholder?: string;
  /** File input accept attribute, e.g. ".yaml,.yml" for a Kubeconfig upload. */
  accept?: string;
  optional?: boolean;
  options?: { value: string; label: string }[];
};

export type ConnectionNode =
  | { kind: "fields"; id: string; label: string; fields: IdpField[] }
  | { kind: "choice"; id: string; label: string; options: ConnectionNode[] };

/** Walks a stored path (array of chosen option ids) down a connection tree
 * and returns the leaf's label — used to turn a backend-stored path like
 * ["kubernetes", "api_key"] back into a human-readable detail string. */
export function resolveLeafLabel(root: ConnectionNode, path: string[]): string | undefined {
  let node = root;
  let i = 0;
  while (node.kind === "choice") {
    const chosenId = path[i];
    const next = chosenId ? node.options.find((o) => o.id === chosenId) : undefined;
    if (!next) return undefined;
    node = next;
    i += 1;
  }
  return node.label;
}

function runtimeBranch(): ConnectionNode {
  return {
    kind: "choice",
    id: "runtime",
    label: "Deployment type",
    options: [
      {
        kind: "fields",
        id: "docker",
        label: "Docker Runtime",
        fields: [
          {
            key: "endpoint_url",
            label: "Endpoint URL",
            kind: "text",
            placeholder: "http://localhost:7007",
          },
          { key: "access_key", label: "Access Key", kind: "secret" },
        ],
      },
      {
        kind: "choice",
        id: "kubernetes",
        label: "Kubernetes authentication",
        options: [
          {
            kind: "fields",
            id: "api_key",
            label: "API Key",
            fields: [
              {
                key: "endpoint_url",
                label: "Endpoint URL",
                kind: "text",
                placeholder: "https://cluster.example.com",
              },
              { key: "api_key", label: "API Key", kind: "secret" },
            ],
          },
          {
            kind: "fields",
            id: "kubeconfig",
            label: "Kubeconfig File",
            fields: [
              {
                key: "kubeconfig_file",
                label: "Kubeconfig File",
                kind: "file",
                accept: ".yaml,.yml",
              },
              { key: "context", label: "Context", kind: "text", optional: true },
            ],
          },
        ],
      },
    ],
  };
}

export type KnownIdp = {
  id: string;
  name: string;
  tagline: string;
  root: ConnectionNode;
};

export const knownIdps: KnownIdp[] = [
  {
    id: "valueops",
    name: "ValueOps",
    tagline: "Contract-driven discovery of governed IDP capabilities",
    root: {
      kind: "fields",
      id: "valueops",
      label: "ValueOps Provider API",
      fields: [
        {
          key: "endpoint_url",
          label: "ValueOps base URL",
          kind: "text",
          placeholder: "https://valueops.example.com",
        },
        {
          key: "api_key",
          label: "ValueOps platform API key",
          kind: "secret",
          placeholder: "vop_••••••••••••••••",
        },
      ],
    },
  },
  {
    id: "backstage",
    name: "Backstage",
    tagline: "Developer portal for service catalogs and software templates",
    root: runtimeBranch(),
  },
  {
    id: "score",
    name: "Score",
    tagline: "Workload specification for platform engineering",
    root: {
      kind: "choice",
      id: "score_protocol",
      label: "Connection method",
      options: [
        {
          kind: "fields",
          id: "a2a",
          label: "A2A Agent",
          fields: [
            {
              key: "endpoint_url",
              label: "A2A endpoint URL",
              kind: "text",
              placeholder: "https://score-agent.example.com/a2a",
            },
            {
              key: "request_format",
              label: "A2A request format",
              kind: "select",
              options: [
                { value: "direct", label: "Direct skill (params.skill)" },
                { value: "message", label: "Message parts (existing agents)" },
              ],
            },
            { key: "access_key", label: "Access Key", kind: "secret" },
          ],
        },
        {
          kind: "fields",
          id: "swagger",
          label: "Swagger API",
          fields: [
            {
              key: "endpoint_url",
              label: "Score API base URL",
              kind: "text",
              placeholder: "https://score-api.example.com/cgi-bin",
            },
            {
              key: "swagger_path",
              label: "Swagger endpoint",
              kind: "text",
              placeholder: "/swagger.json",
            },
            { key: "app_secret", label: "App Secret", kind: "secret" },
          ],
        },
      ],
    },
  },
];

export type CustomIdpOption = {
  id: string;
  name: string;
  description: string;
  fields: IdpField[];
};

export const customIdpOptions: CustomIdpOption[] = [
  {
    id: "agent_based",
    name: "Agent-Based Connection",
    description: "Connect via a lightweight agent installed in your environment.",
    fields: [
      { key: "display_name", label: "Agent name", kind: "text", placeholder: "My agent" },
      {
        key: "endpoint_url",
        label: "Endpoint URL",
        kind: "text",
        placeholder: "https://agent.example.com/a2a",
      },
      {
        key: "request_format",
        label: "A2A request format",
        kind: "select",
        options: [
          { value: "direct", label: "Direct skill (params.skill)" },
          { value: "message", label: "Message parts (existing agents)" },
        ],
      },
      { key: "access_key", label: "Access Key", kind: "secret" },
    ],
  },
  {
    id: "provider_api",
    name: "Provider API Connection",
    description: "Connect any platform implementing the Orchestra provider API contract.",
    fields: [
      {
        key: "display_name",
        label: "Connection name",
        kind: "text",
        placeholder: "My platform",
      },
      {
        key: "endpoint_url",
        label: "Platform base URL",
        kind: "text",
        placeholder: "https://platform.example.com",
      },
      { key: "api_key", label: "API Key", kind: "secret" },
    ],
  },
  {
    id: "api_key",
    name: "API Key Connection",
    description: "Connect directly using an API key issued by your IDP.",
    fields: [
      {
        key: "endpoint_url",
        label: "Endpoint URL",
        kind: "text",
        placeholder: "https://idp.example.com",
      },
      { key: "api_key", label: "API Key", kind: "secret" },
    ],
  },
];
