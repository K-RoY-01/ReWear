/**
 * Environment configuration.
 *
 * Every environment-specific value is read once, validated, and frozen here so
 * that no other module touches `process.env` directly. Values that are optional
 * degrade into a documented fallback (see `ai.fallbackEnabled`).
 */
import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  /**
   * Optional public base URL for this API. Leave empty (default) so stored
   * assets are returned as origin-relative paths (`/uploads/...`); the frontend
   * then resolves them against whichever origin it reaches the API on — direct
   * or through its same-origin dev proxy. Set it only when the API is served
   * from a different host AND the client is not proxied.
   */
  PUBLIC_BASE_URL: z.string().url().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET must be at least 16 characters'),
  COOKIE_NAME: z.string().default('rewear_session'),
  AUTH_TRANSPORT: z.enum(['cookie', 'bearer']).default('cookie'),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(168),
  /**
   * How long "Remember me" keeps a session. Must exceed SESSION_TTL_HOURS, otherwise the cookie
   * outlives the session row it points at and the user is bounced out anyway.
   */
  SESSION_REMEMBER_DAYS: z.coerce.number().int().positive().default(30),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  /**
   * Point the client at any OpenAI-compatible endpoint (Groq, OpenRouter,
   * Gemini's compatibility layer, a local Ollama). Unset means api.openai.com.
   */
  OPENAI_BASE_URL: z.string().url().optional(),
  /**
   * Optional path to the built frontend (`dist/`). When it exists, this process
   * serves the SPA and the API from one origin — the deployment shape described
   * in docs/DEPLOYMENT.md, and what makes http://localhost:5000 a complete app.
   */
  FRONTEND_DIST: z.string().optional(),
  AI_FALLBACK_ON_ERROR: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  OPENAI_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),

  /**
   * Google sign-in. All three are optional: when the client id or secret is
   * missing the "Continue with Google" button is hidden and the OAuth routes
   * refuse cleanly, exactly as the AI and Cloudinary features degrade.
   */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /**
   * Must match the redirect URI registered in the Google Cloud console.
   *
   * Treated as absent when blank: an `=` with nothing after it is what people
   * leave behind when they comment a value out halfway, and failing to boot over
   * an optional convenience override would be a bad trade.
   */
  GOOGLE_REDIRECT_URI: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().url().optional(),
  ),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default('rewear'),

  /**
   * Origins allowed to embed the service pages (the hosted preview pane and the
   * frontend dev server). CSP `frame-ancestors` accepts only 'self'/'none' or
   * exact origins — wildcards and scheme sources are not supported.
   */
  FRAME_ANCESTORS: z
    .string()
    // `https://*.e2b.app` covers the hosted preview pane, whose exact hostname is
    // generated per sandbox. Host-source wildcards are valid CSP source
    // expressions; adjust this list for your own hosting.
    .default(
      "'self' http://localhost:5173 http://localhost:5174 http://localhost:4173 https://*.e2b.app",
    ),
  PREVIEW_ORIGINS: z.string().optional(),

  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  SEED_USER_EMAIL: z.string().email().default('ayesha@rewear.app'),
  SEED_USER_PASSWORD: z.string().min(8).default('rewear123'),
  SEED_PARTNER_EMAIL: z.string().email().default('rahim@rewear.app'),
  SEED_PARTNER_PASSWORD: z.string().min(8).default('rewear123'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  // Fail fast: a misconfigured server must never start quietly.
  console.error(`\nInvalid environment configuration:\n${issues.join('\n')}\n`);
  throw new Error('Environment validation failed');
}

const env = parsed.data;

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

export const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,

  databaseUrl: env.DATABASE_URL,

  frontendUrl: env.FRONTEND_URL.replace(/\/$/, ''),
  publicBaseUrl: (env.PUBLIC_BASE_URL ?? '').replace(/\/$/, ''),
  frontendDist: env.FRONTEND_DIST?.trim() || null,
  allowedOrigins,

  /** Space-separated CSP source list for `frame-ancestors` on HTML pages. */
  frameAncestors: [
    ...env.FRAME_ANCESTORS.split(/\s+/).filter(Boolean),
    ...(env.PREVIEW_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, ''))
      .filter(Boolean),
  ]
    .filter((value, index, list) => list.indexOf(value) === index)
    .join(' '),

  auth: {
    secret: env.AUTH_SECRET,
    cookieName: env.COOKIE_NAME,
    transport: env.AUTH_TRANSPORT,
    sessionTtlMs: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    sessionRememberMs: env.SESSION_REMEMBER_DAYS * 24 * 60 * 60 * 1000,
    /** Cookies require HTTPS in production and are relaxed for localhost. */
    cookieSecure: env.NODE_ENV === 'production',
    cookieSameSite: env.NODE_ENV === 'production' ? ('none' as const) : ('lax' as const),
  },

  google: {
    clientId: env.GOOGLE_CLIENT_ID?.trim() ?? '',
    clientSecret: env.GOOGLE_CLIENT_SECRET?.trim() ?? '',
    redirectUri: env.GOOGLE_REDIRECT_URI?.trim() ?? '',
    /**
     * Both halves of the credential pair are required: a client id with no
     * secret cannot complete the code exchange, and advertising the button in
     * that state would only produce a dead end.
     */
    get enabled() {
      return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
    },
  },

  ai: {
    apiKey: env.OPENAI_API_KEY?.trim() ?? '',
    model: env.OPENAI_MODEL,
    baseUrl: env.OPENAI_BASE_URL ?? null,
    timeoutMs: env.OPENAI_TIMEOUT_MS,
    get enabled() {
      return Boolean(env.OPENAI_API_KEY?.trim());
    },
    /**
     * When no key is configured the analyzer/recommender use the *labelled*
     * local heuristic engine. The API marks every such response with
     * `source: "demo"` so the UI can say so honestly.
     */
    get fallbackEnabled() {
      return !env.OPENAI_API_KEY?.trim();
    },
    /**
     * Whether a *configured but failing* provider degrades to the labelled
     * sample engine instead of returning an error. The response is still marked
     * `source: "demo"` and the label names the real cause, so nothing fake is
     * ever presented as a live model result.
     */
    fallbackOnError: env.AI_FALLBACK_ON_ERROR,
  },

  cloudinary: {
    cloudName: env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: env.CLOUDINARY_API_KEY ?? '',
    apiSecret: env.CLOUDINARY_API_SECRET ?? '',
    folder: env.CLOUDINARY_FOLDER,
    get enabled() {
      return Boolean(
        env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
      );
    },
  },

  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MINUTES * 60 * 1000,
    max: env.RATE_LIMIT_MAX,
    aiMax: env.AI_RATE_LIMIT_MAX,
    authMax: env.AUTH_RATE_LIMIT_MAX,
  },

  seed: {
    userEmail: env.SEED_USER_EMAIL,
    userPassword: env.SEED_USER_PASSWORD,
    partnerEmail: env.SEED_PARTNER_EMAIL,
    partnerPassword: env.SEED_PARTNER_PASSWORD,
  },

  uploads: {
    /** Local disk fallback used when Cloudinary is not configured. */
    dir: 'uploads',
    maxBytes: 6 * 1024 * 1024,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const,
    maxFilesPerEntity: 4,
  },
} as const;

export type AppConfig = typeof config;
