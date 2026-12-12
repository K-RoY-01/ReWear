/**
 * Centralised REST client.
 *
 * All network access goes through `request()` so that base URL handling,
 * auth, timeouts, response-envelope unwrapping and error normalisation live in
 * exactly one place. The AI endpoints are only ever *called* from here — no
 * keys, no provider URLs and no prompts are shipped to the browser.
 */
import { config } from '@/constants/config';

export class ApiError extends Error {
  status: number;
  details?: unknown;
  code?: string;

  constructor(message: string, status = 0, details?: unknown, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const TOKEN_KEY = 'rewear.auth.token';

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* noop */
  }
}

/**
 * Absolute API origin, or '' when the API is same-origin.
 *
 * Two deployment shapes are supported:
 *  - `VITE_API_BASE_URL=/api` (dev proxy, same origin): assets stay relative,
 *    which is what makes the preview pane work.
 *  - `VITE_API_BASE_URL=https://api.example.com/api`: assets are prefixed with
 *    that origin because the app is served from a different host.
 */
export function apiOrigin(): string {
  const base = config.apiBaseUrl.replace(/\/$/, '');
  if (!base || base.startsWith('/')) return '';
  try {
    const origin = new URL(base, window.location.origin).origin;
    return origin === window.location.origin ? '' : origin;
  } catch {
    return '';
  }
}

/**
 * Resolves a path returned by the API into something an <img> can load.
 *
 * The API may return origin-relative paths for locally stored uploads
 * (`/uploads/...`) and for seeded imagery (`/seed/...`). Those live on the API
 * origin, not the app origin, so they are made absolute here. Absolute URLs
 * (Cloudinary, data URLs) are returned untouched.
 */
export function resolveAssetUrl<T>(value: T): T {
  if (typeof value === 'string') return resolveOne(value) as unknown as T;
  if (Array.isArray(value)) return value.map((entry) => resolveAssetUrl(entry)) as unknown as T;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
      key,
      resolveAssetUrl(entry),
    ]);
    return Object.fromEntries(entries) as T;
  }
  return value;
}

function resolveOne(url: string): string {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  if (!url.startsWith('/')) return url;
  const origin = apiOrigin();
  return origin ? `${origin}${url}` : url;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const base = config.apiBaseUrl.replace(/\/$/, '');
  const url = new URL(`${base}${path}`, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

/**
 * Absolute URL for an API path.
 *
 * Needed by flows that must be a *browser navigation* rather than a fetch —
 * the Google consent redirect in particular, because the server answers it with
 * a 302 and `fetch` cannot follow that to a third-party origin.
 */
export function apiUrl(path: string, query?: RequestOptions['query']): string {
  return buildUrl(path, query);
}

/**
 * The API wraps every response as `{ success, data, message }`. Callers expect
 * the payload itself, so the envelope is unwrapped here — one place, not 40
 * service call sites.
 */
function unwrap(payload: unknown): unknown {
  if (payload && typeof payload === 'object' && 'success' in (payload as object)) {
    const envelope = payload as { success?: boolean; data?: unknown };
    if (envelope.success === true) return envelope.data;
  }
  return payload;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal, timeoutMs = 20000 } = options;

  if (!config.apiBaseUrl) {
    throw new ApiError(
      'No API base URL is configured. Set VITE_API_BASE_URL to use backend mode, or stay in demo mode.',
      0,
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  signal?.addEventListener('abort', () => controller.abort());

  try {
    const token = getAuthToken();
    const response = await fetch(buildUrl(path, query), {
      method,
      // Required for the httpOnly session cookie used by the backend.
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const isJson = response.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      const envelope = payload as { message?: unknown; code?: unknown; details?: unknown } | null;
      const message =
        (envelope && typeof envelope.message === 'string' ? envelope.message : null) ??
        `Request failed with status ${response.status}`;
      throw new ApiError(
        message,
        response.status,
        envelope?.details,
        typeof envelope?.code === 'string' ? envelope.code : undefined,
      );
    }

    return unwrap(payload) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', 408);
    }
    if (error instanceof TypeError) {
      // fetch() rejects with TypeError when the network is unreachable or CORS
      // blocks the call — surface an actionable message instead of "Failed to fetch".
      throw new ApiError(
        'We could not reach the ReWear API. Check that the backend is running and that this origin is allowed.',
        0,
      );
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      0,
    );
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Multipart upload. Kept separate from `request()` because the body must stay a
 * FormData (no Content-Type header may be set manually, or the browser will not
 * add the multipart boundary).
 */
async function upload<T>(path: string, form: FormData, timeoutMs = 60000): Promise<T> {
  if (!config.apiBaseUrl) {
    throw new ApiError('Image upload needs the ReWear API. Set VITE_API_BASE_URL.', 0);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const token = getAuthToken();
    const response = await fetch(buildUrl(path), {
      method: 'POST',
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });

    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const envelope = payload as { message?: unknown; code?: unknown } | null;
      throw new ApiError(
        typeof envelope?.message === 'string' ? envelope.message : 'That image could not be uploaded.',
        response.status,
        undefined,
        typeof envelope?.code === 'string' ? envelope.code : undefined,
      );
    }
    return unwrap(payload) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The upload timed out. Try a smaller image.', 408);
    }
    throw new ApiError('That image could not be uploaded. Please try again.', 0);
  } finally {
    clearTimeout(timeout);
  }
}

export const apiClient = {
  get: <T>(path: string, query?: RequestOptions['query'], signal?: AbortSignal) =>
    request<T>(path, { method: 'GET', query, signal }),
  /*
   * `options` exists mainly for AI calls: the server waits up to OPENAI_TIMEOUT_MS (45 s) for the
   * provider, so a call made with the default 20 s budget would abandon work the server is still
   * finishing — which looks to the user like "the AI did nothing".
   */
  post: <T>(path: string, body?: unknown, options?: Pick<RequestOptions, 'timeoutMs' | 'signal'>) =>
    request<T>(path, { method: 'POST', body, ...options }),
  patch: <T>(path: string, body?: unknown, options?: Pick<RequestOptions, 'timeoutMs' | 'signal'>) =>
    request<T>(path, { method: 'PATCH', body, ...options }),
  put: <T>(path: string, body?: unknown, options?: Pick<RequestOptions, 'timeoutMs' | 'signal'>) =>
    request<T>(path, { method: 'PUT', body, ...options }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload,
};
