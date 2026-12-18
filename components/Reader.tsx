"use client";
import {
  type InfiniteData,
  QueryClient,
  QueryClientProvider,
  useQuery,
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
import { auth, api, Brand, Login } from "./session";
import { Card, icons, accent } from "./Card";
const nav = [
  ["home", "Home", House],
  ["explore", "Explore", Compass],
  ["submit", "Submit link", Plus],
  ["saved", "Saved", Bookmark],
  ["profile", "Profile", UserRound],
] as const;
type View = (typeof nav)[number][0] | "item";
export default function Reader({ demo }: { demo: boolean }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 60000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Gate demo={demo} />
    </QueryClientProvider>
  );
}
function Gate({ demo }: { demo: boolean }) {
  const cache = useQueryClient();
  const [id, set] = useState<string | null | undefined>(
    demo ? "demo" : undefined,
  );
  useEffect(() => {
    if (demo) return;
    if (!auth) {
      set(null);
      return;
    }
    const { data } = auth.onAuthStateChange((_, s) => {
      if (!s) cache.clear();
      set(s?.user.id || null);
    });
    return () => data.subscription.unsubscribe();
  }, [cache, demo]);
  const session = useQuery({
    queryKey: ["user", id],
    queryFn: () => api<User>("session", {}),
    enabled: !!id,
  });
  if (id === null) return <Login />;
  if (session.isError)
    return (
      <div className="center">
        <div className="panel">
          <p>{session.error.message}</p>
          <Button onClick={() => session.refetch()}>Retry</Button>
          {!demo && <button onClick={() => auth?.signOut()}>Sign out</button>}
        </div>
      </div>
    );
  if (!session.data)
    return (
      <div className="center">
        <Brand />
        <Skeleton />
      </div>
    );
  return <Shell user={session.data} demo={demo} />;
}
function Shell({ user, demo }: { user: User; demo: boolean }) {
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
            <Submit done={() => go("home")} />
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
                params={params}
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
function Skeleton() {
  return (
    <div aria-label="Loading articles">
      {[0, 1, 2].map((k) => (
        <div className="skeleton" key={k} />
      ))}
    </div>
  );
}
function List({
  params,
  notify,
}: {
  params: object;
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
  } = useInfiniteQuery({
    queryKey: ["feed", params],
    queryFn: ({ pageParam }) =>
      api<Page>("feed", { ...params, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (p) => p.next,
  });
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
  if (isError)
    return (
      <div className="panel">
        <p>{error.message}</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    );
  if (!data) return <Skeleton />;
  if (!data.pages[0].items.length)
    return (
      <div className="panel">
        <Compass />
        No articles found here yet.
      </div>
    );
  return (
    <>
      {data.pages
        .flatMap((p) => p.items)
        .filter((i, n, a) => a.findIndex((x) => x.id === i.id) === n)
        .map((i) => (
          <Card
            key={i.id}
            item={i}
            notify={notify}
            refresh={(kind, on) => {
              client.setQueriesData<InfiniteData<Page>>(
                { queryKey: ["feed"] },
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
                queryKey: ["feed"],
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
function Submit({ done }: { done: () => void }) {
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
              await cache.invalidateQueries({ queryKey: ["feed"] });
              set(true);
            } catch (e) {
              fail((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <p>
            Share a public tech article, video, Instagram profile or post link with your
            circle. We check the public page preview before adding it.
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
