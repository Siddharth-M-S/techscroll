import { createPrivateKey, sign } from "node:crypto";
import { Problem } from "./api";
export const bridge =
  Boolean(process.env.EDGE_SIGNING_KEY) && !process.env.TECHSCROLL_EDGE_RUNTIME;
export async function relay<T>(
  op: string,
  data: unknown = {},
  r?: Request,
): Promise<T> {
  const body = JSON.stringify({
    op,
    data,
    time: Date.now(),
    token: r?.headers.get("authorization"),
  });
  const key = createPrivateKey({
    key: Buffer.from(process.env.EDGE_SIGNING_KEY!, "base64"),
    format: "der",
    type: "pkcs8",
  });
  const signature = sign(null, Buffer.from(body), key).toString("base64");
  const res = await fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL + "/functions/v1/techscroll",
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signature },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(47000),
    },
  );
  const result = await res.json();
  if (!res.ok)
    throw new Problem(
      result.reason || "Could not reach the feed. Please retry.",
      res.status,
    );
  return result as T;
}
