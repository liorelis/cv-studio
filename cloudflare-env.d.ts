declare namespace Cloudflare {
  interface Env {
    ADMIN_SETUP_TOKEN?: string;
    ADMIN_ENTRY_KEY?: string;
    CF_ACCESS_TEAM_DOMAIN?: string;
    CF_ACCESS_AUD?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
