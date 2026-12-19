import { infiniteQueryOptions } from "@tanstack/react-query";
import type { Page } from "@/lib/model";
import { api } from "./session";

export function feedOptions(userId: string, params: object) {
  return infiniteQueryOptions({
    queryKey: ["feed", userId, params] as const,
    queryFn: ({ pageParam, signal }) =>
      api<Page>(
        "feed",
        { ...params, cursor: pageParam },
        AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next,
  });
}

export const homeFilter = { search: "", trending: false };
