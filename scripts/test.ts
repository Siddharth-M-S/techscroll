import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { demo, tx, permit } from "../lib/db";
import { demoId } from "../lib/seed";
import { ingest, prune } from "../lib/classify";
import { metadata, preview, publicAddress } from "../lib/metadata";
import { parseFeed } from "../lib/sources";
import { POST } from "../app/api/feed/route";
if (!demo) throw Error("Only run tests without external DB credentials.");
delete process.env.GEMINI_API_KEY;
const outsider = randomUUID();
const query = (s: string, uid?: string) => tx((q) => q(s), uid);
assert.equal((await query("select * from items", outsider)).length, 0);
assert.equal((await query("select * from items", demoId)).length, 20);
await assert.rejects(query("delete from items", demoId));
await assert.rejects(
  query(
    "insert into likes(item_id,user_id) select id,'" +
      outsider +
      "' from items limit 1",
    demoId,
  ),
  /row-level/,
);
for (let i = 0; i < 11; i++) assert.equal(await permit("manual", 10), i < 10);
for (const address of [
  "127.0.0.1",
  "169.254.169.254",
  "10.0.0.2",
  "192.168.1.1",
])
  assert(!publicAddress(address));
await assert.rejects(preview("http://127.0.0.1/"));
assert.equal(
  metadata("<title>AI</title><p>Text</p>", new URL("https://example.org"))
    .description,
  "Text",
);
const recent = await parseFeed(
  { id: "1", name: "Test", type: "rss", url_or_query: "https://example.com" },
  '<rss version="2.0"><channel><title>Test</title><item><title>AI hardware</title><link>https://example.com/ai</link><pubDate>' +
    new Date().toUTCString() +
    "</pubDate></item><item><title>AI</title><link>https://example.com/old</link><pubDate>Sat, 01 Jan 2000 12:00:00 GMT</pubDate></item></channel></rss>",
);
assert.equal(recent.length, 1);
const c = recent[0];
assert.equal(
  (await ingest([c, c, { ...c, title: "Spring recipes", url: c.url + "2" }]))
    .added,
  1,
);
assert.equal((await ingest([c])).fresh, 0);
assert.equal(
  (await ingest([{ ...c, source_type: "manual", url: c.url + "3" }], demoId))
    .added,
  1,
);
const api = async (body: object) => {
  const res = await POST(
    new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
  assert.equal(res.status, 200);
  return res.json();
};
const a = await api({}),
  b = await api({ cursor: a.next });
assert.equal(a.items.length, 20);
assert.equal(b.items.length, 2);
assert.equal(new Set([...a.items, ...b.items].map((i) => i.id)).size, 22);
const latest = [...a.items, ...b.items].map((i) =>
  Date.parse(
    i.source_type === "manual"
      ? i.created_at
      : (i.published_at ?? i.created_at),
  ),
);
assert(latest.every((time, i) => i === 0 || latest[i - 1] >= time));
const lateArticle = await ingest([
  {
    ...c,
    url: "https://example.org/late-backfill",
    published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
  },
]);
assert.equal(lateArticle.added, 1);
assert.notEqual(
  (await api({})).items[0].url,
  "https://example.org/late-backfill",
);
await api({ kind: "likes", on: true, id: a.items[0].id });
assert.equal((await api({ trending: true })).items[0].likes, 1);
assert.equal((await api({ search: "Transformer", cat: "AI" })).items.length, 2);
await query(
  "update items set created_at=now()-interval '61 days',published_at=now()-interval '61 days'",
);
await prune();
assert.equal((await query("select * from items")).length, 0);
console.log(
  "Passed RLS, quotas, preview safety, RSS recency, dedupe, fallback, manual approval, cursor, trending, search and pruning.",
);
const interrupted = { ...c, url: "https://example.org/rollback" };
await assert.rejects(
  ingest([{ ...interrupted, published_at: "invalid date" }]),
);
assert.equal((await ingest([interrupted])).added, 1);
assert.equal((await ingest([interrupted])).fresh, 0);
await query("delete from items");
console.log("A failed article write rolls back its verdict and is retried.");

const savedFetch = globalThis.fetch;
let calls = 0;
process.env.GEMINI_API_KEY = "mock";
globalThis.fetch = async (_, req) => {
  calls++;
  const prompt = JSON.parse(String(req?.body)).contents[0].parts[0].text;
  const batch = JSON.parse(prompt.split("\n").at(-1));
  assert(batch.length <= 10);
  if (calls === 2) return new Response(null, { status: 429 });
  return Response.json({
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify(
                batch.map((_: unknown, i: number) => ({
                  category: "AI",
                  isTech: true,
                  confidence: i === 0 ? 0.3 : 0.95,
                  brief: {
                    summary: "Short summary",
                    points: i === 1 ? [] : ["First", "Second", "Third"],
                  },
                })),
              ),
            },
          ],
        },
      },
    ],
  });
};
const batch = Array.from({ length: 11 }, (_, i) => ({
  ...c,
  url: "https://example.org/news/" + i,
}));
assert.equal((await ingest(batch)).added, 10);
assert.equal((await ingest(batch)).fresh, 0);
assert.equal(calls, 2);
assert.equal(
  (await query("select * from items where brief is not null")).length,
  8,
);
globalThis.fetch = savedFetch;
console.log(
  "Mock Gemini batching, confidence cutoff, 429 fallback and persistent rejection cache passed.",
);
import http from "node:http";
import { syncBuiltinESMExports } from "node:module";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import { POST as submit } from "../app/api/submit-link/route";
delete process.env.GEMINI_API_KEY;
const get = http.get;
try {
  http.get = ((u: URL, _: unknown, callback: (res: unknown) => void) => {
    const res = Object.assign(
      Readable.from([
        Buffer.from(
          '<meta property="og:title" content="Cloud computing"><meta property="og:description" content="Software"><meta property="og:image" content="/photo.jpg"><meta property="og:site_name" content="Tech">',
        ),
      ]),
      u.pathname === "/redirect"
        ? { statusCode: 302, headers: { location: "http://127.0.0.1/" } }
        : { statusCode: 200, headers: { "content-type": "text/html" } },
    );
    callback(res);
    return new EventEmitter();
  }) as unknown as typeof get;
  syncBuiltinESMExports();
  const send = async (path: string) =>
    submit(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ url: "http://93.184.216.34/" + path }),
      }),
    );
  assert.equal((await (await send("test")).json()).success, true);
  assert.equal((await send("redirect")).status, 400);
  assert.equal(
    (
      await query(
        "select * from items where submitted_by=auth.uid() and source_name='Tech'",
        demoId,
      )
    ).length,
    1,
  );
  console.log("Mock public HTML submission and blocked redirect passed.");
} finally {
  http.get = get;
  syncBuiltinESMExports();
}
import { instagramLink } from "../lib/instagram";
assert.equal(
  instagramLink(new URL("https://www.instagram.com/Technology?hvrq=abc"))?.href,
  "https://www.instagram.com/technology/",
);
assert.equal(
  instagramLink(new URL("https://www.instagram.com.example.org/technology/")),
  undefined,
);
assert.equal(
  metadata(
    "<title>Login</title><p>Private body</p>",
    new URL("https://www.instagram.com/technology/"),
  ).title,
  "",
);
import { embed } from "../lib/embed";
assert.equal(
  embed("https://youtu.be/aircAruvnKk?t=5")?.src,
  "https://www.youtube-nocookie.com/embed/aircAruvnKk",
);
assert.equal(
  embed("https://www.instagram.com/p/AbC12/?igsh=123")?.src,
  "https://www.instagram.com/p/AbC12/embed/",
);
assert.equal(
  embed("https://youtube.com.attacker.test/watch?v=aircAruvnKk"),
  undefined,
);
