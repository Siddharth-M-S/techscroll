// Bound each attempt; leave publisher throttling to the normal schedule.
export async function fetchRssXml(
  url: string,
  request: typeof fetch = fetch,
): Promise<string> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response: Response;
    try {
      response = await request(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
        headers: {
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, text/xml",
          "User-Agent": "TechScroll/1.0 RSS Reader",
        },
      });
      if (response.ok) return await response.text();
    } catch (error) {
      // One retry for fetch/body transport failure, not for malformed feed XML.
      if (!attempt) continue;
      throw error;
    }
    const retryable =
      [502, 503, 504].includes(response.status) &&
      !response.headers.has("Retry-After");
    await response.body?.cancel().catch(() => {});
    if (!attempt && retryable) continue;
    throw new Error("RSS returned HTTP " + response.status);
  }
  throw new Error("RSS fetch exhausted");
}
