import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The API client is the seam between the UI and the backend, so its envelope
 * handling is tested with a stubbed fetch rather than a live server.
 */
describe('api-client', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api');
    vi.stubEnv('VITE_DEMO_MODE', 'false');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  async function loadClient() {
    const mod = await import('@/lib/api-client');
    return mod;
  }

  it('unwraps the {success,data} envelope', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ success: true, data: { id: 'abc' } })));
    const { apiClient } = await loadClient();
    await expect(apiClient.get('/wardrobe')).resolves.toEqual({ id: 'abc' });
  });

  it('sends credentials so the httpOnly session cookie travels', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiClient } = await loadClient();

    await apiClient.get('/notifications');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
  });

  it('surfaces the server error message, status and code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ success: false, code: 'CONFLICT', message: 'That listing is closed.' }, 409),
      ),
    );
    const { apiClient, ApiError } = await loadClient();

    const error = await apiClient.get('/marketplace/listings/1').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(error.message).toBe('That listing is closed.');
  });

  it('attaches a bearer token when one is stored, for bearer deployments', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ success: true, data: null }));
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem('rewear.auth.token', 'stored-token');
    const { apiClient } = await loadClient();

    await apiClient.post('/auth/logout', {});
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer stored-token');
  });

  it('leaves seed and upload paths relative when the API is same-origin', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '/api');
    const { resolveAssetUrl } = await loadClient();
    expect(resolveAssetUrl('/seed/wardrobe-oxford-shirt.webp')).toBe('/seed/wardrobe-oxford-shirt.webp');
    expect(resolveAssetUrl('/uploads/wardrobe/a/b.webp')).toBe('/uploads/wardrobe/a/b.webp');
    // Third-party URLs are returned untouched.
    expect(resolveAssetUrl('https://cdn.example.com/x.webp')).toBe('https://cdn.example.com/x.webp');
    // Missing values pass through untouched so components can render placeholders.
    expect(resolveAssetUrl(null)).toBeNull();
    expect(resolveAssetUrl(undefined)).toBeUndefined();
  });

  it('prefixes the API origin when the API is on another host', async () => {
    const { resolveAssetUrl } = await loadClient();
    expect(resolveAssetUrl('/seed/wardrobe-oxford-shirt.webp')).toBe(
      'http://api.test/seed/wardrobe-oxford-shirt.webp',
    );
  });

  /**
   * Regression: a slow but successful AI call used to be abandoned after 20 s while the server was
   * still waiting up to 45 s for the provider. The user saw nothing happen; the analysis then
   * arrived too late to be used. AI calls now carry their own, longer budget.
   */
  it('keeps an AI call alive past the old 20 s default and aborts at its own budget', async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => {
              aborted = true;
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      ),
    );

    const { apiClient } = await loadClient();
    const pending = apiClient.post('/api/ai/analyze-clothing', {}, { timeoutMs: 60_000 });
    pending.catch(() => {});

    await vi.advanceTimersByTimeAsync(25_000);
    expect(aborted).toBe(false); // the default 20 s budget would have killed it here

    await vi.advanceTimersByTimeAsync(40_000);
    expect(aborted).toBe(true);

    vi.useRealTimers();
  });

  it('gives AI requests a longer budget than ordinary requests', async () => {
    const { config } = await import('@/constants/config');
    expect(config.timeouts.ai).toBeGreaterThan(config.timeouts.default);
    expect(config.timeouts.ai).toBeGreaterThan(45_000); // the server's provider timeout
  });
});
