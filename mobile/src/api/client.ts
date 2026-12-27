/** Client for the Django backend: JWT sign-in with silent refresh, branch header, uploads and readable errors. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Config from 'react-native-config';
import * as Keychain from 'react-native-keychain';

export const API_URL = (Config.API_URL || 'http://localhost:8000').replace(/\/+$/, '');

// ------------------------------------------------------------------ errors
const HTTP_TEXT: Record<number, string> = {
  0: 'Could not reach the server. Check your internet connection and try again.',
  403: 'You do not have access to this.',
  404: 'Not found. It may have been removed.',
  413: 'The file is too large.',
  429: 'Too many attempts. Please wait a minute and try again.',
};

/** Flatten the API's error payloads into one readable sentence. */
export function errorText(data: any): string {
  if (!data) return '';
  if (typeof data === 'string') return data.trimStart().startsWith('<') ? '' : data.slice(0, 300); // "<": an HTML error page
  if (Array.isArray(data)) return data.map(errorText).filter(Boolean).join(' ');
  if (typeof data !== 'object') return String(data);
  if (data.detail) return errorText(data.detail);
  return Object.entries(data)
    .map(([k, v]) => (k === 'non_field_errors' ? errorText(v) : `${k.replace(/_/g, ' ')}: ${errorText(v)}`))
    .join(' · ');
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, data: any = null) {
    super(
      errorText(data) ||
        HTTP_TEXT[status] ||
        (status >= 500 ? 'Something went wrong on the server. Please try again.' : `Request failed (${status}).`),
    );
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
  /** The super admin has switched this module off for the mobile app. */
  get moduleDisabled() {
    return this.status === 403 && this.data?.code === 'module_disabled';
  }
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ------------------------------------------------------------------ tokens (Keychain / Android Keystore)
type Tokens = { access: string; refresh: string };
const TOKENS = { service: 'ums-portal.session' };
let tokens: Tokens | null = null;

export async function loadTokens() {
  try {
    const saved = await Keychain.getGenericPassword(TOKENS);
    tokens = saved ? JSON.parse(saved.password) : null;
  } catch {
    tokens = null; // unreadable (e.g. restored on another phone): sign in again
  }
  return tokens;
}
async function saveTokens(next: Tokens) {
  tokens = next;
  await Keychain.setGenericPassword('session', JSON.stringify(next), {
    ...TOKENS,
    accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}
export async function clearTokens() {
  tokens = null;
  await Keychain.resetGenericPassword(TOKENS).catch(() => {});
}
export const isSignedIn = () => !!tokens;

// ------------------------------------------------------------------ branch (super admin only, others are fixed by the server)
const BRANCH = 'branch';
let branch = '';
export const currentBranch = () => branch;
export async function loadBranch() {
  branch = (await AsyncStorage.getItem(BRANCH)) || '';
}
export async function setBranch(id: number | string | null) {
  branch = id ? String(id) : '';
  await (branch ? AsyncStorage.setItem(BRANCH, branch) : AsyncStorage.removeItem(BRANCH));
}

// ------------------------------------------------------------------ requests
export const events = { onSignedOut: () => {}, onModuleDisabled: () => {} };

export type Params = Record<string, any>;
export type Upload = { uri: string; name: string; type: string; size?: number | null };
type Options = { method?: string; params?: Params; body?: any; signal?: AbortSignal; auth?: boolean };

export function queryString(params?: Params) {
  const parts = Object.entries(params || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** fetch() with a time limit; a dropped connection becomes ApiError(0). */
async function send(url: string, init: RequestInit, signal?: AbortSignal) {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), init.body instanceof FormData ? 180000 : 30000);
  const cancel = () => limit.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  try {
    const res = await fetch(url, { ...init, signal: limit.signal });
    const text = await res.text();
    let data: any = text || null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // not JSON: keep the text
    }
    return { status: res.status, ok: res.ok, data };
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError(0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

let refreshing: Promise<boolean> | null = null;
/** One refresh at a time: the server accepts a refresh token only once. Throws ApiError(0) when offline. */
function refreshSession() {
  refreshing ??= (async () => {
    if (!tokens) return false;
    const r = await send(`${API_URL}/api/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: tokens.refresh }),
    });
    if (r.status >= 500) throw new ApiError(r.status);
    if (!r.ok) return false;
    await saveTokens({ access: r.data.access, refresh: r.data.refresh || tokens!.refresh });
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function api<T = any>(path: string, opts: Options = {}): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_URL}/api/${path}${queryString(opts.params)}`;
  const form = opts.body instanceof FormData;
  const call = () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.auth !== false) {
      if (tokens) headers.Authorization = `Bearer ${tokens.access}`;
      if (branch) headers['X-Branch'] = branch;
    }
    if (opts.body !== undefined && !form) headers['Content-Type'] = 'application/json';
    return send(
      url,
      {
        method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
        headers,
        body: opts.body === undefined ? undefined : form ? opts.body : JSON.stringify(opts.body),
      },
      opts.signal,
    );
  };
  const used = tokens?.access;
  let r = await call();
  if (r.status === 401 && opts.auth !== false) {
    // another request may have refreshed the session while this one was on its way
    const renewed = tokens && tokens.access !== used ? true : await refreshSession();
    if (renewed) r = await call();
    if (r.status === 401) {
      events.onSignedOut();
      throw new ApiError(401, { detail: 'Your session has ended. Please sign in again.' });
    }
  }
  if (!r.ok) {
    const error = new ApiError(r.status, r.data);
    if (error.moduleDisabled) events.onModuleDisabled();
    throw error;
  }
  return r.data as T;
}

export const get = <T = any>(path: string, params?: Params, signal?: AbortSignal) => api<T>(path, { params, signal });
export const post = <T = any>(path: string, body: any = {}) => api<T>(path, { method: 'POST', body });
export const patch = <T = any>(path: string, body: any) => api<T>(path, { method: 'PATCH', body });
export const del = (path: string) => api(path, { method: 'DELETE' });

/** Multipart body. Files are { uri, name, type }; lists repeat the key; blanks are left out. */
export function formData(values: Record<string, any>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      if (v === null || v === undefined || v === '') continue;
      if (isUpload(v)) fd.append(key, { uri: v.uri, name: v.name, type: v.type } as any);
      else fd.append(key, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
  }
  return fd;
}
export const isUpload = (v: any): v is Upload => !!v && typeof v === 'object' && typeof v.uri === 'string';

export async function login(username: string, password: string) {
  const d = await api('auth/login/', { auth: false, body: { username, password, client: 'mobile' } });
  await saveTokens({ access: d.access, refresh: d.refresh });
  return d.user;
}
export async function logout() {
  const refresh = tokens?.refresh;
  if (refresh) await post('auth/logout/', { refresh }).catch(() => {});
  await clearTokens();
}
