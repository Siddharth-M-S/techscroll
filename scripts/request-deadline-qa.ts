import assert from "node:assert/strict";
import { requestWithDeadline, withDeadline } from "../lib/request-deadline";
const fake = (async (_: unknown, init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    const control = init!.signal!;
    control.addEventListener("abort", () => reject(control.reason), {
      once: true,
    });
  })) as typeof fetch;
const keepAlive = setInterval(() => {}, 100);
try {
  await assert.rejects(
    requestWithDeadline(fake, "https://example.org", undefined, 15),
    { name: "TimeoutError" },
  );
  const src = new AbortController();
  const pending = requestWithDeadline(
    fake,
    new Request("https://example.org", { signal: src.signal }),
    undefined,
    1000,
  );
  src.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(await withDeadline(Promise.resolve(42), 1000), 42);
  await assert.rejects(
    withDeadline(new Promise(() => {}), 15),
    /taking too long/,
  );
  console.log(
    "PASS: stalled fetch and session time out; navigation cancels the old request.",
  );
} finally {
  clearInterval(keepAlive);
}
