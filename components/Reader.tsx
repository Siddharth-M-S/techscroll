"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { User } from "@/lib/model";
import { Button } from "./ui/button";
import { auth, api, Brand, Login } from "./session";
import { Skeleton } from "./Skeleton";
import { feedOptions, homeFilter } from "./feed-query";

const FeedShell = lazy(() => import("./FeedShell"));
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
  const lastUser = useRef<string | null>(null);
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
      const next = s?.user.id ?? null;
      if (lastUser.current !== next) cache.clear();
      lastUser.current = next;
      set(next);
    });
    return () => data.subscription.unsubscribe();
  }, [cache, demo]);
  useEffect(() => {
    if (demo || !id || new URLSearchParams(location.search).has("item")) return;
    // This uses the same per-account cache as Home. The feed API independently
    // enforces membership; rendering still waits for a verified member session.
    void cache.prefetchInfiniteQuery(feedOptions(id, homeFilter));
  }, [cache, demo, id]);
  const session = useQuery({
    queryKey: ["user", id],
    queryFn: ({ signal }) => api<User>("session", {}, signal),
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
  if (!id) return null;
  return (
    <Suspense
      fallback={
        <div className="center">
          <Brand />
          <Skeleton />
        </div>
      }
    >
      <FeedShell key={id} cacheId={id} user={session.data} demo={demo} />
    </Suspense>
  );
}
