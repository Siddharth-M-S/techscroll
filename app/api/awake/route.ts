import { bridge, relay } from "@/lib/bridge";
import { endpoint, cron } from "@/lib/api";
import { tx } from "@/lib/db";
export const dynamic = "force-dynamic";
export const GET = endpoint(async (r) => {
  cron(r);
  if (bridge) return relay("awake");
  await tx((q) => q("select id from sources limit 1"));
  return { ok: true };
});
