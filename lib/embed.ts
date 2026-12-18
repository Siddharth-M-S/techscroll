import { instagramLink } from "./instagram";

export function embed(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return;
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port)
    return;
  const ig = instagramLink(u);
  if (ig) return { name: "Instagram", src: ig.href + "embed/" };
  const host = u.hostname.replace(/^(www|m)\./, "");
  const id =
    host === "youtu.be"
      ? u.pathname.slice(1)
      : ["youtube.com", "youtube-nocookie.com"].includes(host)
        ? u.pathname === "/watch"
          ? u.searchParams.get("v")
          : u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1]
        : null;
  if (id && /^[\w-]{11}$/.test(id))
    return {
      name: "YouTube",
      src: "https://www.youtube-nocookie.com/embed/" + id,
    };
}
