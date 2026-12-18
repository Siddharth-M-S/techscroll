import { embed } from "@/lib/embed";
import { BookOpen, Play, ChevronUp } from "lucide-react";
import { useState } from "react";
import {
  Bookmark,
  Heart,
  Share2,
  ArrowUpRight,
  Sparkles,
  CodeXml,
  Smartphone,
  ShieldCheck,
  Cloud,
  Bot,
  Boxes,
  Orbit,
  Video,
  Link2,
} from "lucide-react";
import type { Item } from "@/lib/model";
import { api } from "./session";
export const icons = {
  AI: Sparkles,
  Coding: CodeXml,
  Gadgets: Smartphone,
  Security: ShieldCheck,
  Cloud,
  Robotics: Bot,
  Web3: Boxes,
  Other: Orbit,
};
export const colors = {
  AI: "#b498ff",
  Coding: "#66aaff",
  Gadgets: "#ffad69",
  Security: "#44d6ad",
  Cloud: "#72c8ff",
  Robotics: "#f683ae",
  Web3: "#f9cb62",
  Other: "#94a3b8",
};
export function accent(cat: Item["category"]) {
  return { "--accent": colors[cat] } as React.CSSProperties;
}
function age(date: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(date)) / 60000),
  );
  if (minutes >= 10080)
    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return minutes < 1
    ? "now"
    : minutes < 60
      ? minutes + "m ago"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h ago"
        : Math.floor(minutes / 1440) + "d ago";
}
export function Card({
  item: i,
  notify,
  refresh,
}: {
  item: Item;
  notify: (text: string) => void;
  refresh: (kind: "likes" | "bookmarks", on: boolean) => void;
}) {
  const [failed, hide] = useState(false),
    [pending, set] = useState<"likes" | "bookmarks">();
  const liked = pending === "likes" ? !i.liked : i.liked,
    saved = pending === "bookmarks" ? !i.saved : i.saved;
  const Icon = icons[i.category];
  const [open, toggle] = useState(false);
  const media = embed(i.url);
  const video = media?.name === "YouTube";
  const label = video
    ? "Watch here"
    : media
      ? "View here"
      : i.brief
        ? "Key takeaways"
        : "Read excerpt";
  const control = {
    onClick: () => toggle(!open),
    "aria-expanded": open,
    "aria-controls": "read-" + i.id,
  };

  const href = { href: i.url, target: "_blank", rel: "noopener noreferrer" };
  async function change(kind: "likes" | "bookmarks") {
    if (pending) return;
    set(kind);
    const on = kind === "likes" ? !i.liked : !i.saved;
    try {
      await api("feed", { kind, id: i.id, on });
      refresh(kind, on);
    } catch {
      notify("Could not save the change. Try again.");
    } finally {
      set(undefined);
    }
  }
  return (
    <article style={accent(i.category)}>
      <button
        type="button"
        className="art"
        {...control}
        aria-label={label + " — " + i.title}
      >
        <Icon size={74} />
        {i.image_url && !failed && (
          <img
            referrerPolicy="no-referrer"
            onError={() => hide(true)}
            loading="lazy"
            alt={i.title}
            src={i.image_url}
          />
        )}
        {video && (
          <span className="play">
            <Play fill="currentColor" />
          </span>
        )}
      </button>
      <div className="copy">
        <div className="by">
          <span className="source">
            {i.source_type === "youtube" ? (
              <Video />
            ) : i.source_type === "manual" ? (
              <Link2 />
            ) : null}
            {i.source_name}
          </span>
          <span>·</span>
          {i.source_type === "manual" && i.has_submitter ? (
            <time dateTime={i.created_at}>Shared {age(i.created_at)}</time>
          ) : i.published_at ? (
            <time dateTime={i.published_at}>{age(i.published_at)}</time>
          ) : (
            <span>Sample</span>
          )}
          <span className="badge">{i.category}</span>
        </div>
        <div className="articleLink">
          <h2>
            <button {...control}>{i.title}</button>
          </h2>
          {(!open || media) && <p>{i.description}</p>}
        </div>
        <div className="actions">
          <button
            aria-label="Like"
            aria-pressed={liked}
            onClick={() => change("likes")}
          >
            <Heart />
            {i.likes + Number(liked) - Number(i.liked)}
          </button>
          <button
            aria-label="Bookmark"
            aria-pressed={saved}
            onClick={() => change("bookmarks")}
          >
            <Bookmark />
          </button>
          <button
            aria-label="Copy share link"
            onClick={async () => {
              const link = location.origin + "/?item=" + i.id;
              try {
                await navigator.clipboard.writeText(link);
                notify("Link copied");
              } catch {
                window.prompt("Copy this private link", link);
              }
            }}
          >
            <Share2 />
          </button>
          <button className="expand" {...control}>
            {open ? (
              <ChevronUp />
            ) : video ? (
              <Play />
            ) : media ? (
              <Link2 />
            ) : i.brief ? (
              <Sparkles />
            ) : (
              <BookOpen />
            )}
            {open ? "Close" : label}
          </button>
          <a
            {...href}
            aria-label="Open original in a new tab"
            title="Open original"
          >
            <ArrowUpRight />
          </a>
        </div>
      </div>
      <section id={"read-" + i.id} className="reading" hidden={!open}>
        {open && (
          <>
            {media ? (
              <>
                <iframe
                  title={i.title}
                  className={video ? "player" : "insta"}
                  src={media.src}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
                <small>
                  If the embed is unavailable, open the original below.
                </small>
              </>
            ) : i.brief ? (
              <>
                <h3>
                  {i.brief.sample
                    ? "Sample summary"
                    : "AI summary · Based on the publisher excerpt"}
                </h3>
                <p>{i.brief.summary}</p>
                <ul>
                  {i.brief.points.map((point, n) => (
                    <li key={n}>{point}</li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <h3>Publisher excerpt</h3>
                <p>
                  {i.description || "This source did not provide an excerpt."}
                </p>
              </>
            )}
            <a {...href}>
              {media ? "Open on " + media.name : "Read full article"}
              <ArrowUpRight />
            </a>
          </>
        )}
      </section>
    </article>
  );
}
