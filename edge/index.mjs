import { verify, createPublicKey } from "node:crypto";
import { Buffer } from "node:buffer";
import { POST as feed } from "../app/api/feed/route";
import { POST as session } from "../app/api/session/route";
import { tx, permit } from "../lib/db";
import { member, endpoint, Problem } from "../lib/api";
import { ingest } from "../lib/classify";
const key = createPublicKey({
  format: "der",
  type: "spki",
  key: Buffer.from(VERIFICATION_KEY, "base64"),
});
const run = endpoint(async (r) => {
  const { op, data } = await r.json();
  switch (op) {
    case "awake":
      await tx((q) => q("select id from sources limit 1"));
      return { ok: true };
    case "sources":
      return tx((q) =>
        q(
          "select * from sources where active and (type='rss' or last_fetched_at is null or last_fetched_at<now()-interval '11 hours') order by last_fetched_at nulls first",
        ),
      );
    case "quota":
      return permit("youtube", 2);
    case "collect":
      for (const id of data.fetched)
        await tx((q) =>
          q("update sources set last_fetched_at=now() where id=$1", [id]),
        );
      return ingest(data.items);
    case "submit":
      if (!(await permit("submit:" + (await member(r)).id, 10)))
        throw new Problem("Daily limit reached. Try again tomorrow.", 429);
      return true;
    case "save":
      return ingest([data], (await member(r)).id);
    default:
      throw new Problem("Unsupported action");
  }
});
Deno.serve(async (r) => {
  try {
    if (r.method !== "POST") return new Response(null, { status: 405 });
    const raw = await r.text();
    if (
      !verify(
        null,
        Buffer.from(raw),
        key,
        Buffer.from(r.headers.get("x-signature") || "", "base64"),
      )
    )
      return new Response(null, { status: 403 });
    const { time, op, data, token } = JSON.parse(raw);
    if (!Number.isFinite(time) || Math.abs(Date.now() - time) > 90000)
      return new Response(null, { status: 403 });
    const req = new Request(r.url, {
      method: "POST",
      headers: { authorization: token || "" },
      body: JSON.stringify(
        op === "session" || op === "feed" ? data : { op, data },
      ),
    });
    if (op === "session") return await session(req);
    if (op === "feed") return await feed(req);
    return await run(req);
  } catch (e) {
    console.error(e.name);
    return Response.json({ reason: "Service unavailable" }, { status: 500 });
  }
});
