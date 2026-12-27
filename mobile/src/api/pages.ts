import { useInfiniteQuery } from '@tanstack/react-query';
import { type ApiError, type Params, get } from './client';

type Paged<T> = { count: number; next: string | null; results: T[] };
/** A paginated list that loads the next page when the end of the list comes into view. */
export function usePages<T = any>(path: string | null, params: Params = {}, pageSize = 25) {
  const q = useInfiniteQuery<Paged<T>, ApiError>({
    queryKey: [path, 'pages', params],
    enabled: path !== null,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => get(path!, { ...params, page: pageParam, page_size: pageSize }, signal),
    getNextPageParam: (last, all) => (last.next ? all.length + 1 : undefined),
  });
  return {
    rows: q.data?.pages.flatMap(p => p.results),
    count: q.data?.pages[0]?.count ?? 0,
    error: q.error,
    refetch: q.refetch,
    more: () => {
      if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage();
    },
    loadingMore: q.isFetchingNextPage,
  };
}
