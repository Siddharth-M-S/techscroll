import { bridge, relay } from "./bridge";
import Parser from "rss-parser";
import { z } from "zod";
import { image } from "./metadata";
import { permit, tx } from "./db";
import { ingest } from "./classify";
import type { Candidate } from "./model";
type Source = {
  id: string;
  name: string;
  type: "rss" | "youtube";
  url_or_query: string;
};
const rss = new Parser<
  Record<string, never>,
  { media?: { $: { url: string } } }
>({
  customFields: {
    item: [
      ["media:thumbnail", "media"],
      ["media:content", "media"],
    ],
  },
});
const cutoff = () => Date.now() - 7 * 86400000;
export async function parseFeed(s: Source, xml: string): Promise<Candidate[]> {
  const feed = await rss.parseString(xml);
  return feed.items.flatMap((i) => {
    const time = Date.parse(i.isoDate || i.pubDate || "");
    if (
      !i.title ||
      !i.link ||
      !Number.isFinite(time) ||
      time < cutoff() ||
      time > Date.now() + 300000
    )
      return [];
    const src =
      i.media?.$?.url ||
      i.enclosure?.url ||
      i.content?.match(/<img[^>]+src=["']([^"']+)/i)?.[1];
    return [
      {
        title: i.title,
        description: i.contentSnippet || "",
        published_at: new Date(time).toISOString(),
        image_url: image(src, i.link),
        source_name: s.name,
        source_type: "rss" as const,
        source_url: s.url_or_query,
        url: i.link,
      },
    ];
  });
}
const video = z.object({
  id: z.object({ videoId: z.string() }),
  snippet: z.object({
    title: z.string(),
    description: z.string(),
    publishedAt: z.iso.datetime(),
    channelTitle: z.string(),
    thumbnails: z.object({ medium: z.object({ url: z.string() }) }),
  }),
});
async function fetchSource(s: Source): Promise<Candidate[]> {
  const init = {
    cache: "no-store" as const,
    signal: AbortSignal.timeout(7000),
  };
  if (s.type === "rss") {
    const r = await fetch(s.url_or_query, {
      ...init,
      headers: {
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "TechScroll/1.0 RSS Reader",
      },
    });
    if (!r.ok) throw Error();
    return parseFeed(s, await r.text());
  }
  const key = process.env.YOUTUBE_API_KEY;
  if (
    !key ||
    !(bridge ? await relay<boolean>("quota") : await permit("youtube", 2))
  )
    return [];
  const p = new URLSearchParams({
    part: "snippet",
    type: "video",
    order: "date",
    publishedAfter: new Date(cutoff()).toISOString(),
    maxResults: "10",
  });
  if (s.url_or_query.startsWith("channel:"))
    p.set("channelId", s.url_or_query.slice(8));
  else p.set("q", s.url_or_query);
  const r = await fetch("https://www.googleapis.com/youtube/v3/search?" + p, {
    ...init,
    headers: { "X-Goog-Api-Key": key },
  });
  if (!r.ok) throw Error();
  return video
    .array()
    .parse((await r.json()).items)
    .map(({ id, snippet: v }) => ({
      source_type: "youtube",
      source_name: v.channelTitle,
      source_url: "https://www.youtube.com",
      title: v.title,
      description: v.description,
      url: "https://www.youtube.com/watch?v=" + id.videoId,
      image_url: image(v.thumbnails.medium.url),
      published_at: v.publishedAt,
    }));
}
export async function collect() {
  const sources = bridge
    ? await relay<Source[]>("sources")
    : ((await tx((q) =>
        q(
          `select * from sources where active and (type='rss' or last_fetched_at is null or last_fetched_at<now()-interval '11 hours') order by last_fetched_at nulls first`,
        ),
      )) as Source[]);
  const failed: string[] = [],
    fetched: string[] = [];
  const lists = await Promise.all(
    sources.map(async (s) => {
      try {
        if (s.type === "youtube" && !process.env.YOUTUBE_API_KEY) return [];
        const recent = await fetchSource(s);
        if (bridge) fetched.push(s.id);
        else
          await tx((q) =>
            q("update sources set last_fetched_at=now() where id=$1", [s.id]),
          );
        return recent;
      } catch {
        failed.push(s.name);
        return [];
      }
    }),
  );
  const candidates = lists
    .flat()
    .sort((a, b) => a.published_at!.localeCompare(b.published_at!));
  const result = bridge
    ? await relay<{ added: number; fresh: number }>("collect", {
        fetched,
        items: candidates.map((c) => ({
          ...c,
          title: c.title.slice(0, 240),
          description: c.description.slice(0, 600),
        })),
      })
    : await ingest(candidates);
  return { ...result, failed, found: candidates.length };
}
