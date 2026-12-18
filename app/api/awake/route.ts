import { endpoint, cron } from "@/lib/api";
import { tx } from "@/lib/db";
export const dynamic = "force-dynamic";
export const GET = endpoint(async (r) => {
  cron(r);
  await tx((q) => q("select id from sources limit 1"));
  return { ok: true };
});
