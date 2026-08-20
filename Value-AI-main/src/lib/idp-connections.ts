export type IdpFieldKind = "text" | "secret" | "file";

export type IdpField = {
  key: string;
  label: string;
  kind: IdpFieldKind;
  placeholder?: string;
  /** File input accept attribute, e.g. ".yaml,.yml" for a Kubeconfig upload. */
  accept?: string;
  optional?: boolean;
};

export type ConnectionNode =
  | { kind: "fields"; id: string; label: string; fields: IdpField[] }
  | { kind: "choice"; id: string; label: string; options: ConnectionNode[] };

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
    id: "backstage",
    name: "Backstage",
    tagline: "Developer portal for service catalogs and software templates",
    root: runtimeBranch(),
  },
  {
    id: "score",
    name: "Score",
    tagline: "Workload specification for platform engineering",
    root: runtimeBranch(),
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
      {
        key: "endpoint_url",
        label: "Endpoint URL",
        kind: "text",
        placeholder: "https://idp.example.com",
      },
      { key: "access_key", label: "Access Key", kind: "secret" },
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
