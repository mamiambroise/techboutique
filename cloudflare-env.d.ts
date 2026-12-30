declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TECHBOUTIQUE_PREVIEW_DEMO?: string;
    TECHBOUTIQUE_OWNER_EMAIL?: string;
    TECHZONE_INITIAL_ADMIN?: string;
    // Comptes natifs : amorçage du premier Superadmin (à retirer après usage).
    TECHBOUTIQUE_BOOTSTRAP_TOKEN?: string;
    // Ancien hébergement Sites uniquement : honorer les en-têtes oai-*.
    TECHBOUTIQUE_TRUST_LEGACY_HEADERS?: string;
  }
}
