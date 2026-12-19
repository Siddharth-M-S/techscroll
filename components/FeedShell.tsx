"use client";
import {
  type InfiniteData,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState, useRef } from "react";
import {
  Bookmark,
  Compass,
  Sun,
  Moon,
  House,
  Search,
  UserRound,
  Plus,
  Clock3,
  TrendingUp,
  Heart,
  LogOut,
  Link2,
  Check,
  ArrowLeft,
} from "lucide-react";
import { categories, type Page, type User } from "@/lib/model";
import { Button } from "./ui/button";
import { auth, api, Brand } from "./session";
import { Skeleton } from "./Skeleton";
import { feedOptions } from "./feed-query";
import { Card, icons, accent } from "./Card";
const nav = [
  ["home", "Home", House],
  ["explore", "Explore", Compass],
  ["submit", "Submit link", Plus],
  ["saved", "Saved", Bookmark],
  ["profile", "Profile", UserRound],
] as const;
type View = (typeof nav)[number][0] | "item";
export default function Shell({
  user,
  demo,
  cacheId,
}: {
  user: User;
  demo: boolean;
  cacheId: string;
}) {
  const [item, setItem] = useState(() =>
    new URLSearchParams(location.search).get("item"),
  );
  const [view, select] = useState<View>(item ? "item" : "home"),
    [cat, topic] = useState(""),
    [search, set] = useState(""),
    [term, query] = useState(""),
    [source, filter] = useState(""),
    [trending, sort] = useState(false),
    [liked, like] = useState(false),
    [light, theme] = useState(() => localStorage.getItem("theme") === "light"),
    [msg, notify] = useState("");
  useEffect(() => {
    const t = setTimeout(() => query(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    const t = setTimeout(() => notify(""), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  function go(v: View, c = "") {
    if (item) {
      history.replaceState(null, "", "/");
      setItem(null);
    }
    select(v);
    topic(c);
    filter("");
    like(false);
    sort(false);
    set("");
    query("");
    window.scrollTo(0, 0);
  }
  const params = {
    id: item || undefined,
    cat: cat || undefined,
    source: source || undefined,
    search: term,
    trending,
    list:
      view === "saved"
        ? "saved"
        : view === "profile"
          ? liked
            ? "liked"
            : "saved"
          : undefined,
  };
  const avatar = (
    <span className="avatar">{user.username.slice(0, 2).toUpperCase()}</span>
  );
  const box = (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label="Search articles"
        placeholder="Search articles..."
        maxLength={100}
        value={search}
        onChange={(e) => {
          if (view !== "explore") go("explore");
          set(e.target.value);
        }}
      />
    </label>
  );
  return (
    <div className={"root " + (light ? "light" : "")}>
      <header>
        <div>
          <Brand />
          {box}
          <div className="tools">
            <button
              aria-label="Toggle theme"
              onClick={() => {
                localStorage.setItem("theme", light ? "dark" : "light");
                theme(!light);
              }}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <Button onClick={() => go("submit")}>
              <Plus />
              Submit link
            </Button>
            <button aria-label="Open profile" onClick={() => go("profile")}>
              {avatar}
            </button>
          </div>
        </div>
      </header>
      <div className="wrap">
        <aside>
          <nav>
            {nav.map(([v, label, I]) => (
              <button
                key={v}
                aria-label={label}
                aria-current={view === v ? "page" : undefined}
                onClick={() => go(v)}
              >
                <I />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="topics">
            <h3>Categories</h3>
            {categories.map((c) => {
              const I = icons[c];
              return (
                <button
                  key={c}
                  style={accent(c)}
                  aria-pressed={cat === c}
                  onClick={() => go("explore", cat === c ? "" : c)}
                >
                  <I />
                  {c}
                </button>
              );
            })}
          </div>
          {demo && <small>Demo · Sample articles</small>}
        </aside>
        <main>
          {view === "submit" ? (
            <Submit cacheId={cacheId} done={() => go("home")} />
          ) : (
            <>
              <div className="heading">
                <h1>
                  {view === "home"
                    ? "Home feed"
                    : view === "explore"
                      ? "Explore"
                      : view === "item"
                        ? "Shared article"
                        : view === "profile"
                          ? "Profile"
                          : "Saved"}
                </h1>
                {view === "home" && (
                  <div className="toggle">
                    <button
                      aria-pressed={!trending}
                      onClick={() => sort(false)}
                    >
                      <Clock3 />
                      Latest
                    </button>
                    <button aria-pressed={trending} onClick={() => sort(true)}>
                      <TrendingUp />
                      Trending
                    </button>
                  </div>
                )}
                {view === "item" && (
                  <button onClick={() => go("home")}>
                    <ArrowLeft />
                    Home
                  </button>
                )}
              </div>
              {view === "explore" && (
                <div className="filters">
                  {box}
                  <select
                    aria-label="Category"
                    value={cat}
                    onChange={(e) => topic(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Source"
                    value={source}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">All sources</option>
                    <option value="rss">RSS</option>
                    <option value="youtube">YouTube</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
              )}
              {view === "profile" && (
                <div className="profile">
                  {avatar}
                  <b>@{user.username}</b>
                  {demo ? (
                    <small>Local demo</small>
                  ) : (
                    <button onClick={() => auth?.signOut()}>
                      <LogOut />
                      Sign out
                    </button>
                  )}
                  <div className="toggle">
                    <button aria-pressed={!liked} onClick={() => like(false)}>
                      <Bookmark />
                      Saved
                    </button>
                    <button aria-pressed={liked} onClick={() => like(true)}>
                      <Heart />
                      Liked
                    </button>
                  </div>
                </div>
              )}
              <List
                key={JSON.stringify(params)}
                cacheId={cacheId}
                params={params}
                live={view === "home" && !trending}
                notify={notify}
              />
            </>
          )}
        </main>
      </div>
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
function List({
  cacheId,
  params,
  live,
  notify,
}: {
  cacheId: string;
  params: object;
  live: boolean;
  notify: (s: string) => void;
}) {
  const client = useQueryClient(),
    ref = useRef<HTMLButtonElement>(null);
  const {
    data,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
    error,
    refetch,
  } = useInfiniteQuery(feedOptions(cacheId, params));
  const queryKey = feedOptions(cacheId, params).queryKey;
  const [online, setOnline] = useState(true);
  const [checkedAt, setCheckedAt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refreshLock = useRef(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [offered, setOffered] = useState<Page>();
  const [now, setNow] = useState(Date.now);
  const latest = data?.pages[0];
  const incoming =
    offered?.items.filter(
      (item) => !latest?.items.some((shown) => shown.id === item.id),
    ).length ?? 0;

  const check = useRef<(() => Promise<Page | undefined>) | undefined>(
    undefined,
  );
  check.current = async () => {
    if (refreshLock.current || !navigator.onLine) return;
    refreshLock.current = true;
    setRefreshing(true);
    try {
      const page = await api<Page>("feed", params, AbortSignal.timeout(8000));
      setOffered(page);
      setCheckedAt(Date.now());
      setRefreshFailed(false);
      return page;
    } catch {
      setRefreshFailed(true);
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  };
  useEffect(() => {
    if (!live) return;
    let lastCheck = Date.now();
    const updateOnline = () => {
      setOnline(navigator.onLine);
      setNow(Date.now());
    };
    const requestCheck = (minimumGap: number) => {
      updateOnline();
      if (
        document.visibilityState !== "visible" ||
        !navigator.onLine ||
        Date.now() - lastCheck < minimumGap
      )
        return;
      lastCheck = Date.now();
      void check.current?.();
    };
    const resume = () => requestCheck(30_000);
    const reconnect = () => requestCheck(0);
    const timer = window.setInterval(() => requestCheck(90_000), 90_000);
    const clock = window.setInterval(updateOnline, 30_000);
    updateOnline();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", updateOnline);
    };
  }, [live]);

  const show = async (page: Page) => {
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<InfiniteData<Page>>(queryKey, {
      pages: [page],
      pageParams: [undefined],
    });
    setOffered(undefined);
    window.scrollTo(0, 0);
  };
  const newest =
    latest?.items.reduce(
      (time, item) =>
        item.source_type === "manual" || !item.published_at
          ? time
          : Math.max(time, Date.parse(item.published_at) || 0),
      0,
    ) ?? 0;
  const shown = data?.pages.flatMap((page) => page.items) ?? [];
  const seen = new Set<string>();
  const unique = shown.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const status = !online
    ? "Offline. Showing the last loaded feed."
    : refreshFailed
      ? "Couldn’t check for updates. Your feed is still here."
      : newest && now - newest >= 5 * 60_000
        ? "No recent publisher update in this view."
        : "";
  const controls = live && (
    <div className="panel feed-status">
      <span role="status">{status}</span>
      <small>
        {checkedAt > 0 && (
          <>
            Last checked{" "}
            {new Date(checkedAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </>
        )}
      </small>
      <div aria-live="polite">
        {incoming > 0 && offered && (
          <Button onClick={() => void show(offered)}>New updates</Button>
        )}
      </div>
      <Button
        disabled={!online || refreshing}
        onClick={() => void check.current?.()}
      >
        {refreshing ? "Checking…" : "Check for updates"}
      </Button>
    </div>
  );
  useEffect(() => {
    if (!ref.current || !hasNextPage || isFetchingNextPage || isError) return;
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) void fetchNextPage();
      },
      { rootMargin: "280px" },
    );
    o.observe(ref.current);
    return () => o.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, isError]);
  if (isError && !data)
    return (
      <div className="panel">
        <p>{error.message}</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    );
  if (!data)
    return (
      <>
        {controls}
        <Skeleton />
      </>
    );
  if (!unique.length)
    return (
      <>
        {controls}
        <div className="panel">
          <Compass />
          No articles found here yet.
        </div>
      </>
    );
  return (
    <>
      {controls}
      {isError && (
        <div className="panel" role="status">
          Couldn’t load more articles. Your current feed is still here.{" "}
          <Button onClick={() => void fetchNextPage()}>Retry</Button>
        </div>
      )}
      {unique.map((i) => (
        <Card
          key={i.id}
          item={i}
          notify={notify}
          refresh={(kind, on) => {
            client.setQueriesData<InfiniteData<Page>>(
              { queryKey: ["feed", cacheId] },
              (old) =>
                old && {
                  ...old,
                  pages: old.pages.map((page) => ({
                    ...page,
                    items: page.items.map((it) =>
                      it.id !== i.id
                        ? it
                        : kind === "likes"
                          ? {
                              ...it,
                              liked: on,
                              likes: it.likes + Number(on) - Number(it.liked),
                            }
                          : { ...it, saved: on },
                    ),
                  })),
                },
            );

            void client.invalidateQueries({
              queryKey: ["feed", cacheId],
              refetchType: "none",
            });
            if ("list" in params && params.list) void refetch();
          }}
        />
      ))}
      {hasNextPage &&
        (isFetchingNextPage ? (
          <Skeleton />
        ) : (
          <button ref={ref} onClick={() => fetchNextPage()}>
            Load more
          </button>
        ))}
    </>
  );
}
function Submit({ done, cacheId }: { done: () => void; cacheId: string }) {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [ok, set] = useState(false);
  const cache = useQueryClient();
  return (
    <>
      <div className="heading">
        <h1>Submit link</h1>
      </div>
      {ok ? (
        <div className="panel">
          <Check />
          Added to your feed.<Button onClick={done}>View feed</Button>
        </div>
      ) : (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            fail("");
            wait(true);
            try {
              await api("submit-link", {
                url: new FormData(e.currentTarget).get("url"),
              });
              await cache.invalidateQueries({ queryKey: ["feed", cacheId] });
              set(true);
            } catch (e) {
              fail((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <p>
            Share a public tech article, video, Instagram profile or post link
            with your circle. We check the public page preview before adding it.
          </p>
          <label>
            Public URL
            <input
              name="url"
              placeholder="https://"
              required
              type="url"
              maxLength={2000}
            />
          </label>
          <small>
            10 submissions per day. Titles and descriptions may be sent to
            Gemini.
          </small>
          {error && <p role="alert">{error}</p>}
          <Button disabled={busy}>
            <Link2 />
            {busy ? "Checking link…" : "Submit link"}
          </Button>
        </form>
      )}
    </>
  );
}
