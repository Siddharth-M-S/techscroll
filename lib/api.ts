import { configured } from "./ready";
import { createClient } from "@supabase/supabase-js";
import { demo, tx } from "./db";
import { demoId } from "./seed";
import { z } from "zod";
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function endpoint(fn: (r: Request) => Promise<unknown>) {
  return async (r: Request) => {
    if (!demo && !configured())
      return Response.json(
        {
          success: false,
          reason: "TechScroll is being connected. Please try later.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    try {
      return Response.json(await fn(r), {
        headers: { "Cache-Control": "private,no-store" },
      });
    } catch (e) {
      const error =
        e instanceof Problem
          ? e
          : e instanceof z.ZodError
            ? new Problem("Check your entries and try again.")
            : new Problem("Request failed. Please try again.", 500);
      if (error.status === 500)
        console.error("Request failed", (e as { code?: string }).code);
      return Response.json(
        { success: false, reason: error.message },
        { status: error.status },
      );
    }
  };
}
export function cron(r: Request) {
  if (
    !process.env.CRON_SECRET ||
    r.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    throw new Problem("Unauthorized", 401);
}
export function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function member(r: Request) {
  let id = demoId;
  if (!demo) {
    const token = r.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new Problem("Sign in again.", 401);
    const { data } = await admin().auth.getUser(token);
    if (!data.user) throw new Problem("Sign in again.", 401);
    id = data.user.id;
  }
  const [u] = await tx(
    (q) => q("select id,username from users where id=$1", [id]),
    id,
  );
  if (!u) throw new Problem("An invitation is required.", 403);
  return { id, username: String(u.username) };
}
