import { cron, endpoint } from "@/lib/api";
import { collect } from "@/lib/sources";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = endpoint(async (r) => {
  cron(r);
  return collect();
});
