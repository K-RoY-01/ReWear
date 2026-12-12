import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { config } from './config/env';
import { logger } from './utils/logger';
import { attachUser } from './middleware/auth';
import { apiLimiter } from './middleware/rate-limit';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { databaseHealthy } from './config/prisma';
import { uploadsRoot } from './integrations/cloudinary.client';
import apiRoutes from './routes';
import { openApiDocument } from './openapi';

/**
 * Locates the built frontend, if there is one.
 *
 * Serving the SPA from the API process gives one origin for everything: cookies
 * stay first-party, asset URLs stay relative, and there is no CORS surface. It
 * is optional — without a build the API runs exactly as before.
 */
function resolveFrontendDist(): string | null {
  const candidates = [
    config.frontendDist,
    path.resolve(process.cwd(), '..', 'dist'),
    path.resolve(process.cwd(), 'dist'),
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, 'index.html'))) return candidate;
  }
  return null;
}

/**
 * CSP for the app shell. The API's default policy (`default-src 'none'`) is
 * right for JSON and wrong for a document, so served HTML gets the policy a
 * real page needs — while still refusing anything off-origin.
 */
function appShellCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${config.frameAncestors}`,
  ].join('; ');
}

export function createApp(): Express {
  const app = express();

  // Required for correct `secure` cookie handling behind Render/Vercel proxies.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      // The API only serves JSON and images; CSP here is a hard backstop.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  /**
   * Browser-facing pages (the service probe at `/` and the API reference at
   * `/api/docs`) must be embeddable, otherwise the hosted preview pane shows a
   * blank frame. JSON API responses are never framed, so relaxing the two
   * framing headers for HTML routes only keeps the API's protection intact.
   */
  app.use((req, res, next) => {
    const wantsHtml = req.method === 'GET' && !req.path.startsWith('/api/');
    const isApiDocs = req.method === 'GET' && (req.path === '/api/docs' || req.path === '/api/docs/');
    if (!wantsHtml && !isApiDocs) return next();

    res.removeHeader('X-Frame-Options');
    const csp = res.getHeader('Content-Security-Policy');
    if (typeof csp === 'string') {
      // `frame-ancestors` accepts only 'self'/'none' or exact origins, so the
      // allow-list is configurable (FRAME_ANCESTORS / PREVIEW_ORIGINS).
      res.setHeader(
        'Content-Security-Policy',
        csp.replace(/frame-ancestors[^;]*/i, `frame-ancestors ${config.frameAncestors}`),
      );
    }
    return next();
  });

  /**
   * CORS is an explicit allow-list. Requests without an Origin header (curl,
   * server-to-server, same-origin) are always allowed.
   */
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const clean = origin.replace(/\/$/, '');
        if (config.allowedOrigins.includes(clean) || clean === config.frontendUrl) {
          return callback(null, true);
        }
        logger.warn({ origin }, 'blocked by CORS');
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  if (!config.isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: { ignore: (req) => req.url === '/api/health' },
      }),
    );
  }

  // Local upload fallback (only used when Cloudinary is not configured).
  app.use(
    `/${config.uploads.dir}`,
    express.static(uploadsRoot, { maxAge: '7d', fallthrough: true, index: false }),
  );

  // Static imagery used by `npm run seed`, so the seeded data looks complete.
  app.use(
    '/seed',
    express.static(path.resolve(process.cwd(), 'public/seed'), {
      maxAge: '7d',
      fallthrough: true,
      index: false,
    }),
  );

  app.get('/api/health', async (_req, res) => {
    const healthy = await databaseHealthy();
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      data: {
        status: healthy ? 'ok' : 'degraded',
        database: healthy ? 'connected' : 'unreachable',
        /*
         * Report the provider and model, not just "configured": an operator
         * debugging a failure needs to know which model is being called, and
         * whether the labelled sample engine is in play.
         */
        ai: config.ai.enabled ? `openai:${config.ai.model}` : 'demo-fallback',
        aiFallbackOnError: config.ai.fallbackOnError,
        storage: config.cloudinary.enabled ? 'cloudinary' : 'local-disk',
        env: config.env,
        time: new Date().toISOString(),
      },
    });
  });

  app.get('/api/docs/openapi.json', (_req, res) => res.json(openApiDocument));

  /**
   * Root service probe. Visiting the bare host in a browser should explain what
   * this service is and how to reach it, not return a 404 JSON blob.
   */
  const frontendDist = resolveFrontendDist();

  if (!frontendDist) {
    app.get('/', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>ReWear API</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
 html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body{font:15px/1.6 ui-sans-serif,system-ui,-apple-system,sans-serif;margin:0;padding:2.5rem 1.5rem;
      background:#faf8f2;color:#252b28}
 main{max-width:720px;margin:0 auto}
 .eyebrow{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#737b75;font-weight:600}
 h1{font-size:1.75rem;color:#183d2d;margin:.35rem 0 .25rem;letter-spacing:-.01em}
 p{margin:.4rem 0}
 code{background:#e6efe8;color:#1e4634;padding:1px 5px;border-radius:4px;font-size:13px}
 a{color:#285c43}
 .card{background:#fff;border:1px solid #e6e8e3;border-radius:12px;padding:1rem 1.15rem;margin-top:1rem}
 ul{margin:.5rem 0 0;padding-left:1.15rem}
 li{margin:.18rem 0}
 .ok{display:inline-block;background:#e6efe8;color:#183d2d;border-radius:999px;
     padding:2px 10px;font-size:12px;font-weight:600}
</style></head>
<body><main>
 <div class="eyebrow">ReWear · Circular Fashion Platform</div>
 <h1>ReWear API</h1>
 <p><span class="ok">service running</span> &nbsp; env <code>${config.env}</code></p>
 <p>This host serves the REST API only. The React frontend runs separately on
    <code>http://localhost:5173</code>.</p>

 <div class="card">
  <p><strong>Useful endpoints</strong></p>
  <ul>
   <li><a href="/api/health"><code>GET /api/health</code></a> — service, database, AI and storage status</li>
   <li><a href="/api"><code>GET /api</code></a> — endpoint index</li>
   <li><a href="/api/docs"><code>GET /api/docs</code></a> — API reference</li>
   <li><a href="/api/docs/openapi.json"><code>GET /api/docs/openapi.json</code></a> — OpenAPI 3 spec</li>
  </ul>
 </div>

 <div class="card">
  <p><strong>Current capabilities</strong></p>
  <ul>
   <li>AI analysis: <code>${config.ai.enabled ? `OpenAI (${config.ai.model})` : 'local heuristic fallback (demo-labelled)'}</code></li>
   <li>Image storage: <code>${config.cloudinary.enabled ? 'Cloudinary' : 'local disk (/uploads)'}</code></li>
   <li>Auth transport: <code>${config.auth.transport}</code></li>
  </ul>
 </div>
</main></body></html>`);
    });
  }

  app.get('/api/docs', (_req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>ReWear API</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
 body{font:15px/1.6 ui-sans-serif,system-ui,sans-serif;margin:0;padding:2rem;background:#faf8f2;color:#252b28}
 h1{font-size:1.5rem;color:#183d2d}code{background:#e6efe8;padding:1px 5px;border-radius:4px}
 table{border-collapse:collapse;width:100%;max-width:900px;margin-top:1rem;font-size:13px}
 th,td{border:1px solid #dbe2dc;padding:6px 8px;text-align:left;vertical-align:top}
 th{background:#e6efe8}a{color:#285c43}
</style></head>
<body><h1>ReWear API</h1>
<p>Machine-readable spec: <a href="/api/docs/openapi.json"><code>/api/docs/openapi.json</code></a></p>
<p>Import that URL into Postman, Insomnia or Swagger Editor. Health check: <a href="/api/health"><code>/api/health</code></a></p>
</body></html>`);
  });

  app.use('/api', apiLimiter, attachUser, apiRoutes);

  if (frontendDist) {
    const indexFile = path.join(frontendDist, 'index.html');

    /*
     * Hashed assets are immutable; index.html must never be cached or a deploy
     * would keep serving the previous bundle.
     */
    app.use(
      express.static(frontendDist, {
        index: false,
        setHeaders(res, filePath) {
          res.setHeader(
            'Cache-Control',
            filePath.endsWith('index.html')
              ? 'no-cache'
              : 'public, max-age=31536000, immutable',
          );
        },
      }),
    );

    /*
     * Client-side routing: any GET that is not the API, uploads or seeded
     * imagery is the app shell. The negative lookahead keeps API 404s as JSON.
     */
    app.get(
      /^\/(?!api(?:\/|$)|uploads(?:\/|$)|seed(?:\/|$)).*/,
      (_req, res) => {
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Security-Policy', appShellCsp());
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      },
    );
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

/** Static assets path exported for the tests. */
export const staticUploadsPath = path.join(uploadsRoot);
