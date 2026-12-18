// Fail closed while a new installation is being connected.
export function configured() {
  if (process.env.TECHSCROLL_EDGE_RUNTIME) return true;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("https://") &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    (process.env.EDGE_SIGNING_KEY ||
      (process.env.SUPABASE_SERVICE_ROLE_KEY &&
        process.env.DATABASE_URL?.startsWith("postgres"))) &&
    process.env.INVITE_CODE &&
    process.env.CRON_SECRET,
  );
}
