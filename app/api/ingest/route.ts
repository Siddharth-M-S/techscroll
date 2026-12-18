import { createHash } from "node:crypto";
import { cron, endpoint } from "@/lib/api";
import { collect } from "@/lib/sources";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = endpoint(async (r) => {
  const token = r.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (
    !token ||
    createHash("sha256").update(token).digest("hex") !==
      process.env.SCHEDULE_TOKEN_SHA256
  )
    cron(r);
  return collect();
});
