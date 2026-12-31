import handler from "vinext/server/fetch-handler";
import { previewBlock } from "../lib/preview-guard.mjs";
import { superadminBoot } from "../lib/superadmin-boot.mjs";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    // Aperçu public en simulation uniquement : refuse les API réelles avant
    // tout traitement, pour qu'aucun en-tête d'identité forgé ne soit honoré.
    const blocked = previewBlock(request, env);
    if (blocked) return blocked;
    // Sas Superadmin simulation : page légère servie avant le bundle
    // de gestion, inventaire/réparation bornée des données locales,
    // puis redirection ?pret=1. Aperçu uniquement (voir le module).
    const boot = superadminBoot(request, env);
    if (boot) return boot;
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
