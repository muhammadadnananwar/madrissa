/** Who is signed in, and which modules the super admin lets them use in the app. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearTokens,
  currentBranch,
  events,
  get,
  isSignedIn,
  loadBranch,
  loadTokens,
  login,
  logout,
  setBranch,
} from '../api/client';
import { queryClient, useApi } from '../api/query';
import { toast } from '../ui/toast';
import type { AppModule, User } from './types';

type Status = 'loading' | 'out' | 'in';
type Session = {
  status: Status;
  user: User | null;
  modules: AppModule[];
  /** Branch the super admin works in; "" is all branches. */
  branch: string;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Read the user and the modules again. */
  refresh: () => Promise<void>;
  changeBranch: (id: number | null) => Promise<void>;
  setUser: (user: User) => void;
};
const Context = createContext<Session | null>(null);
const CACHE = 'session'; // last known user and modules, so the app opens at once and also without internet

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [modules, setModules] = useState<AppModule[]>([]);
  const [branch, setBranchState] = useState('');
  const signedIn = status === 'in';

  const forget = useCallback(async () => {
    await Promise.all([clearTokens(), setBranch(null), AsyncStorage.removeItem(CACHE)]);
    queryClient.clear();
    setStatus('out');
    setUser(null);
    setModules([]);
    setBranchState('');
  }, []);

  useEffect(() => {
    (async () => {
      const [tokens, cached] = await Promise.all([loadTokens(), AsyncStorage.getItem(CACHE), loadBranch()]);
      // iOS keeps the keychain when the app is deleted: without its cache this is a fresh installation
      if (!tokens || !cached) return forget();
      const saved = JSON.parse(cached);
      setUser(saved.user);
      setModules(saved.modules);
      setBranchState(currentBranch());
      setStatus('in');
    })().catch(forget);
  }, [forget]);

  // Keep both up to date while the app is open: a module switched off in the portal disappears within a minute.
  const me = useApi<User>(signedIn ? 'auth/me/' : null);
  const list = useApi<{ modules: AppModule[] }>(signedIn ? 'mobile/modules/' : null, undefined, {
    refetchInterval: 60000,
  });
  const reloadModules = list.refetch;
  useEffect(() => {
    if (me.data) setUser(me.data);
  }, [me.data]);
  useEffect(() => {
    if (list.data) setModules(list.data.modules);
  }, [list.data]);
  useEffect(() => {
    if (signedIn && user) AsyncStorage.setItem(CACHE, JSON.stringify({ user, modules })).catch(() => {});
  }, [signedIn, user, modules]);

  useEffect(() => {
    events.onSignedOut = () => {
      if (!isSignedIn()) return;
      forget();
      toast('Your session has ended. Please sign in again.', 'error');
    };
    events.onModuleDisabled = () => {
      reloadModules();
    };
  }, [forget, reloadModules]);

  const value = useMemo<Session>(
    () => ({
      status,
      user,
      modules,
      branch,
      setUser,
      signIn: async (username, password) => {
        const u: User = await login(username, password);
        try {
          setModules((await get('mobile/modules/')).modules);
        } catch (e) {
          await clearTokens();
          throw e;
        }
        setUser(u);
        setStatus('in');
      },
      signOut: async () => {
        await logout();
        await forget();
      },
      refresh: async () => {
        await Promise.all([me.refetch(), list.refetch()]);
      },
      changeBranch: async id => {
        await setBranch(id);
        setBranchState(currentBranch());
        await queryClient.resetQueries(); // every screen reads its data again for the chosen branch
      },
    }),
    [status, user, modules, branch, forget, me, list],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const s = useContext(Context);
  if (!s) throw new Error('SessionProvider is missing');
  return s;
}
/** The signed-in user (screens behind the sign-in always have one). */
export const useUser = () => useSession().user as User;

export function useModules() {
  const { modules } = useSession();
  return useMemo(() => ({ list: modules, has: (key: string) => modules.some(m => m.key === key) }), [modules]);
}
