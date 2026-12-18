import { get as getHttp } from "node:http";
import { instagramLink } from "./instagram";
import { Agent, get as getHttps } from "node:https";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { Parser } from "htmlparser2";
import type { Candidate } from "./model";
import { canonical } from "./classify";
export function publicAddress(address: string) {
  return ipaddr.parse(address).range() === "unicast";
}
function validate(u: URL) {
  if (
    !["https:", "http:"].includes(u.protocol) ||
    u.port ||
    u.username ||
    u.password ||
    u.hostname.startsWith("[")
  )
    throw Error();
}
export function image(src?: string, base?: string) {
  if (!src) return;
  try {
    const u = new URL(src, base);
    validate(u);
    if (u.protocol === "https:" && u.href.length <= 2000) return u.href;
  } catch {}
}
export function metadata(html: string, base: URL) {
  const m: Record<string, string> = Object.create(null);
  let field = "",
    title = "",
    first = "";
  new Parser({
    onopentag(n, a) {
      if (n === "meta" && a.content)
        m[(a.property || a.name || "").toLowerCase()] = a.content.trim();
      if (n === "title" || (n === "p" && !first)) field = n;
    },
    ontext(t) {
      if (field === "title") title += t;
      if (field === "p") first += t;
    },
    onclosetag(n) {
      if (field === n) field = "";
    },
  }).end(html);
  const instagram = /(^|\.)instagram\.com$/i.test(base.hostname);
  return {
    title: m["og:title"] || (instagram ? "" : title.trim()),
    description: m["og:description"] || (instagram ? "" : first.trim()),
    image_url: image(m["og:image"], base.href),
    source_name: m["og:site_name"] || base.hostname,
  };
}
export async function preview(raw: string): Promise<Candidate> {
  const signal = AbortSignal.timeout(5000);
  const timeout = new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(Error()), { once: true }),
  );
  let u = new URL(canonical(raw));
  u = instagramLink(u) ?? u;
  for (let i = 0; i <= 3; i++) {
    validate(u);
    const instagram = instagramLink(u)?.href === u.href;
    const { address, family } = await Promise.race([
      lookup(u.hostname, { family: 4 }),
      timeout,
    ]);
    if (!publicAddress(address)) throw Error();
    // Pin each hop to its validated IPv4 address. No credentials, cookies or browser automation.
    const get = u.protocol === "https:" ? getHttps : getHttp;
    const res = await new Promise<import("node:http").IncomingMessage>(
      (resolve, reject) => {
        get(
          u,
          {
            agent:
              instagram && process.env.HTTPS_PROXY
                ? new Agent({ proxyEnv: process.env, keepAlive: false })
                : false,
            family,
            lookup: (_h, _o, cb) => cb(null, address, family),
            signal,
            headers: {
              Accept: "text/html",
              "User-Agent": "TechScroll-LinkPreview/1.0",
            },
          },
          resolve,
        ).on("error", reject);
      },
    );
    if (
      res.headers.location &&
      [301, 302, 303, 307, 308].includes(res.statusCode || 0)
    ) {
      res.destroy();
      if (instagram) throw Error();
      u = new URL(res.headers.location, u);
      continue;
    }
    if (
      res.statusCode !== 200 ||
      !/^text\/html(?:;|$)/i.test(res.headers["content-type"] || "") ||
      (!instagram && Number(res.headers["content-length"]) > 1000000)
    ) {
      res.destroy();
      throw Error();
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const b of res) {
      size += b.length;
      if (size > 1000000) throw Error();
      chunks.push(b);
      if (instagram && Buffer.concat(chunks).includes("</head>")) break;
    }
    const data = metadata(Buffer.concat(chunks).toString(), u);
    if (
      !data.title ||
      (instagram &&
        /^(instagram|login|log in|sign up)(?:$| [•|·])/i.test(data.title))
    )
      throw Error();
    if (instagram) data.source_name = "Instagram";
    return {
      ...data,
      source_type: "manual",
      source_url: u.origin,
      url: u.href,
      published_at: null,
    };
  }
  throw Error();
}
