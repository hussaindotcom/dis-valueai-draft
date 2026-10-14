import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url: import.meta.env["VITE_KEYCLOAK_URL"] || "http://127.0.0.1:8010/unused",
  realm: import.meta.env["VITE_KEYCLOAK_REALM"] || "orchestra",
  clientId: import.meta.env["VITE_KEYCLOAK_CLIENT_ID"] || "orchestra-ui",
});

// Explicit development-only fixture mode. Production builds always use real Keycloak.
if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_VALIDATION_DEMO"] === "true") {
  keycloak.init = async () => {
    if (!["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      throw new Error("Fixture authentication is available only on localhost");
    }
    keycloak.token = "local-fixture-only";
    keycloak.authenticated = true;
    return true;
  };
  keycloak.updateToken = async () => false;
  keycloak.logout = async () => {
    window.location.reload();
  };
}

export default keycloak;
