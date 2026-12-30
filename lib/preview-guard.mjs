// Verrouillage de l'aperçu public (simulation uniquement).
//
// Sur un hébergement indépendant comme Cloudflare Workers, les en-têtes
// d'identité oai-authenticated-* ne sont plus fournis par une passerelle de
// confiance : n'importe quel visiteur pourrait les forger et usurper un
// compte. Tant que l'authentification TECHBOUTIQUE native n'existe pas,
// l'aperçu en ligne doit donc rester une simulation : les pages et les modes
// démo (données fictives locales au navigateur) fonctionnent, mais toutes les
// routes /api/* réelles sont refusées dès que TECHBOUTIQUE_PREVIEW_DEMO=1.
//
// Sans cette variable, le comportement est strictement inchangé.

export function isPreviewDemo(env) {
  const value = env?.TECHBOUTIQUE_PREVIEW_DEMO;
  return value === "1" || value === "true" || value === true;
}

// Retourne une Response de refus si la requête doit être bloquée, sinon null.
export function previewBlock(request, env) {
  if (!isPreviewDemo(env)) return null;
  let pathname;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return null;
  }
  if (pathname !== "/api" && !pathname.startsWith("/api/")) return null;
  return Response.json(
    {
      error:
        "Aperçu en mode simulation : les services réels sont désactivés. " +
        "Utilisez les comptes de démonstration (/?demo=admin ou /marche?demo=1).",
      preview: true,
    },
    {
      status: 403,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
