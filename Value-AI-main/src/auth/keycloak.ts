import Keycloak from "keycloak-js";

type KeycloakRuntimeConfig = {
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
};

let keycloak: Keycloak | undefined;
let initialization: Promise<boolean> | undefined;

async function loadRuntimeConfig(): Promise<KeycloakRuntimeConfig> {
  const response = await fetch("/runtime-config.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Loading runtime configuration failed with HTTP ${response.status}.`);
  }

  const config: unknown = await response.json();
  if (
    typeof config !== "object" ||
    config === null ||
    !("keycloakUrl" in config) ||
    typeof config.keycloakUrl !== "string" ||
    !config.keycloakUrl.trim() ||
    !("keycloakRealm" in config) ||
    typeof config.keycloakRealm !== "string" ||
    !config.keycloakRealm.trim() ||
    !("keycloakClientId" in config) ||
    typeof config.keycloakClientId !== "string" ||
    !config.keycloakClientId.trim()
  ) {
    throw new Error("Runtime configuration must provide the Keycloak URL, realm, and client ID.");
  }

  return {
    keycloakUrl: config.keycloakUrl,
    keycloakRealm: config.keycloakRealm,
    keycloakClientId: config.keycloakClientId,
  };
}

export function initializeKeycloak(): Promise<boolean> {
  if (!initialization) {
    initialization = loadRuntimeConfig()
      .then((config) => {
        keycloak = new Keycloak({
          url: config.keycloakUrl,
          realm: config.keycloakRealm,
          clientId: config.keycloakClientId,
        });
        return keycloak.init({
          onLoad: "login-required",
          pkceMethod: "S256",
          checkLoginIframe: false,
        });
      })
      .catch((error: unknown) => {
        initialization = undefined;
        keycloak = undefined;
        throw error;
      });
  }
  return initialization;
}

export function getKeycloak(): Keycloak {
  if (!keycloak) {
    throw new Error("Keycloak has not been initialized.");
  }
  return keycloak;
}
