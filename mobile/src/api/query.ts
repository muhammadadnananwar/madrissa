/** Server data on the screens: cached, refreshed when the app comes back to the front, and retried when offline. */
import { QueryClient, focusManager, useMutation, useQuery } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { toast } from '../ui/toast';
import { ApiError, type Params, get, messageOf } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20000,
      retry: (count, error) => count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
    },
  },
});
AppState.addEventListener('change', state => focusManager.setFocused(state === 'active'));

/** GET an endpoint. Pass null as the path while its parameters are not known yet. */
export function useApi<T = any>(path: string | null, params?: Params, options: { refetchInterval?: number } = {}) {
  return useQuery<T, ApiError>({
    queryKey: [path, params || {}],
    queryFn: ({ signal }) => get<T>(path!, params, signal),
    enabled: path !== null,
    ...options,
  });
}

/** Reload everything read from these endpoints (matched by the start of the path); without a path, all of it. */
export function reload(...paths: string[]) {
  return queryClient.invalidateQueries({
    predicate: q => !paths.length || paths.some(p => String(q.queryKey[0]).startsWith(p)),
  });
}

/** Run a save / action: `busy` while it runs, then a short message. Returns undefined when it failed. */
export function useAction() {
  const m = useMutation({ mutationFn: (fn: () => Promise<any>) => fn() });
  const run = async <T>(fn: () => Promise<T>, done?: string | ((r: T) => string)): Promise<T | undefined> => {
    try {
      const r = await m.mutateAsync(fn);
      const text = typeof done === 'function' ? done(r) : done ?? r?.detail;
      if (text) toast(text);
      return r === undefined || r === null ? (true as any) : r;
    } catch (e) {
      toast(messageOf(e), 'error');
      return undefined;
    }
  };
  return { run, busy: m.isPending };
}
