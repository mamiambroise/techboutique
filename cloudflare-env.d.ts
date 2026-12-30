declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TECHBOUTIQUE_PREVIEW_DEMO?: string;
    TECHBOUTIQUE_OWNER_EMAIL?: string;
    TECHZONE_INITIAL_ADMIN?: string;
  }
}
