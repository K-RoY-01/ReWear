/**
 * Environment configuration. Everything environment-specific lives here so
 * components never read `import.meta.env` directly.
 */

const rawMode = (import.meta.env.VITE_APP_MODE ?? 'auto') as 'auto' | 'api' | 'demo';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim();

/**
 * A local vision model (Ollama, LM Studio) can take a minute or more per image on a CPU, so the
 * browser's patience has to be configurable: VITE_AI_TIMEOUT_MS. Free hosted tiers answer in
 * seconds and can keep the 60 s default.
 */
const configuredAiTimeout = Number(import.meta.env.VITE_AI_TIMEOUT_MS);
const aiTimeoutMs =
  Number.isFinite(configuredAiTimeout) && configuredAiTimeout > 0 ? configuredAiTimeout : 60_000;

/**
 * `api`   – always talk to the REST backend.
 * `demo`  – always use the seeded local adapter.
 * `auto`  – use the backend when VITE_API_BASE_URL is set, otherwise demo.
 */
export const dataMode: 'api' | 'demo' =
  rawMode === 'demo' ? 'demo' : rawMode === 'api' ? 'api' : apiBaseUrl ? 'api' : 'demo';

export const config = {
  appName: 'ReWear',
  tagline: 'Give Your Clothes a Longer Life',
  apiBaseUrl,
  dataMode,
  rawMode,
  isDemo: dataMode === 'demo',
  cloudinary: {
    cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ?? '',
    uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ?? '',
    get enabled() {
      return Boolean(
        import.meta.env.VITE_CLOUDINARY_CLOUD_NAME &&
          import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET,
      );
    },
  },
  ai: {
    analyzeEndpoint: '/api/ai/analyze-clothing',
    recommendEndpoint: '/api/ai/recommend-outfits',
  },
  /**
   * Request budgets. `ai` must exceed the server's own provider timeout
   * (OPENAI_TIMEOUT_MS) or the browser gives up on a call the
   * server is still completing — the classic "sometimes the live model works,
   * sometimes nothing happens" symptom. Override with VITE_AI_TIMEOUT_MS when
   * the provider is a local model, which is far slower than a hosted one.
   */
  timeouts: {
    default: 20_000,
    ai: aiTimeoutMs,
    upload: 60_000,
  },
  upload: {
    maxBytes: 6 * 1024 * 1024,
    acceptedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
    acceptAttribute: 'image/jpeg,image/png,image/webp,image/avif',
    maxFiles: 4,
  },
  demo: {
    storageKey: 'rewear.demo.db.v2',
    sessionKey: 'rewear.demo.session.v1',
    latencyMs: { min: 320, max: 820 },
  },
} as const;

export const DEMO_ACCOUNT = {
  email: 'demo@rewear.app',
  password: 'rewear123',
  name: 'Ayesha Rahman',
} as const;
