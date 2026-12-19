import assert from "node:assert/strict";
import { fetchRssXml } from "../lib/rss-fetch";
let calls = 0;
const url = "https://example.org/feed";
const request = (async (_: unknown, init?: RequestInit) => {
  assert(init?.signal instanceof AbortSignal);
  return ++calls === 1
    ? new Response("busy", { status: 503 })
    : new Response("<rss/>");
}) as typeof fetch;
assert.equal(await fetchRssXml(url, request), "<rss/>");
assert.equal(calls, 2);
for (const [code, retryAfter, count] of [
  [429, false, 1],
  [404, false, 1],
  [503, true, 1],
  [502, false, 2],
] as const) {
  calls = 0;
  await assert.rejects(
    fetchRssXml(url, (async () => {
      calls++;
      return new Response("busy", {
        status: code,
        headers: retryAfter ? { "Retry-After": "30" } : {},
      });
    }) as typeof fetch),
    new RegExp(String(code)),
  );
  assert.equal(calls, count);
}
console.log(
  "PASS: RSS retries transient failures once but respects throttling and permanent failures.",
);
