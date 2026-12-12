/**
 * OpenAI client.
 *
 * The key never leaves the server. Every call is time-boxed and every failure
 * mode is translated into an `AppError` the API can return safely.
 */
import OpenAI from 'openai';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { aiInvalidResponse, aiQuotaExhausted, aiUnavailable } from '../utils/errors';
import { RETRY_DELAY_MS, isRetryableProviderError } from './retry-policy';

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!config.ai.apiKey) throw aiUnavailable('No AI provider is configured on the server.');
  if (!client) {
    client = new OpenAI({
      apiKey: config.ai.apiKey,
      /*
       * `baseURL` lets any OpenAI-compatible provider stand in for OpenAI —
       * Groq, OpenRouter, Gemini's compatibility layer, a local Ollama. Unset
       * means the SDK's default (api.openai.com).
       */
      ...(config.ai.baseUrl ? { baseURL: config.ai.baseUrl } : {}),
      timeout: config.ai.timeoutMs,
      /*
       * Retries are handled explicitly by `withOneRetry` below, not by the SDK. The SDK retries
       * *timeouts* as well as rate limits, which multiplied the worst case to attempts x timeout
       * and made slow-but-healthy analyses look like a client-side timeout.
       */
      maxRetries: 0,
    });
  }
  return client;
}

/**
 * Runs a provider call once, and once more only if the provider answered quickly with a transient
 * refusal (429/5xx). See `retry-policy.ts` for why a timeout is never retried.
 */
async function withOneRetry<T>(label: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isRetryableProviderError(error)) throw error;
    const waitMs = retryDelayFrom(error);
    logger.warn({ err: error, waitMs }, `${label}: provider asked us to retry; waiting ${waitMs}ms`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return run();
  }
}

/**
 * Prefers the provider's own `Retry-After` over our guess — but never waits so long that the browser
 * gives up first. The client budget is 60 s, so a few seconds is the most that can safely be spent.
 */
const MAX_RETRY_WAIT_MS = 4_000;

function retryDelayFrom(error: unknown): number {
  const headers = (error as { headers?: { get?: (key: string) => string | null } })?.headers;
  const retryAfter = Number(headers?.get?.('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_WAIT_MS);
  }
  return RETRY_DELAY_MS;
}

export interface VisionRequest {
  systemPrompt: string;
  userPrompt: string;
  /** Data URL or public https URL of the image. */
  imageUrl: string;
  maxTokens?: number;
}

/**
 * Sends an image + instructions and returns the raw text reply. All network,
 * auth and quota errors are converted to a 503 so the frontend can show a
 * retry affordance rather than a stack trace.
 */
export async function requestVisionCompletion(input: VisionRequest): Promise<string> {
  const openai = getClient();

  try {
    const response = await withOneRetry('openai vision request', () =>
      openai.chat.completions.create(
      {
        model: config.ai.model,
        temperature: 0.2,
        max_tokens: input.maxTokens ?? 900,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: input.systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: input.userPrompt },
              {
                type: 'image_url',
                /* `detail` is OpenAI-specific — other compatible providers reject it. */
                image_url: config.ai.baseUrl
                  ? { url: input.imageUrl }
                  : { url: input.imageUrl, detail: 'low' as const },
              },
            ],
          },
        ],
      },
      { timeout: config.ai.timeoutMs },
      ),
    );

    const text = response.choices[0]?.message?.content;
    if (!text || text.trim().length === 0) {
      throw aiInvalidResponse('The AI service returned an empty result.');
    }
    return text;
  } catch (error) {
    logger.error({ err: error }, 'openai vision request failed');
    throw translateProviderError(error, { imageRelated: true });
  }
}

/**
 * A 429 means two very different things on a free tier, and the user needs to know which:
 * a per-minute limit clears in a minute, a daily allowance does not clear until the provider resets.
 * The provider's own wording is quoted (trimmed) so nobody has to guess.
 */
function describeRateLimit(providerError: {
  error?: { message?: string; code?: string };
  message?: string;
}): string {
  const raw = String(providerError?.error?.message ?? providerError?.message ?? '').trim();
  const haystack = `${raw} ${providerError?.error?.code ?? ''}`;
  const scope = /per\s*day|daily|PER_DAY|free_tier_requests/i.test(haystack)
    ? 'the daily free-tier allowance is used up, so it will not clear until the provider resets'
    : 'the per-minute free-tier limit is in effect, so waiting about a minute is usually enough';
  const quoted = raw ? ` Provider said: ${raw.slice(0, 220)}` : '';
  return `The AI service is rate limited — ${scope}.${quoted}`;
}

/**
 * Turns a provider SDK error into an error the API can return honestly.
 *
 * The important distinction is between "try again later" and "this will never
 * work until someone acts": a quota refusal and an invalid key both look like
 * generic failures if you only read the HTTP status.
 */
function translateProviderError(error: unknown, options: { imageRelated?: boolean } = {}): Error {
  const providerError = error as {
    status?: number;
    code?: string;
    type?: string;
    error?: { code?: string; type?: string };
  };

  const status = providerError?.status;
  const code = providerError?.code ?? providerError?.error?.code ?? '';
  const type = providerError?.type ?? providerError?.error?.type ?? '';

  // Billing refusals arrive as 429, but they are not rate limits.
  if (
    code === 'insufficient_quota' ||
    code === 'credit_balance_exhausted' ||
    type === 'insufficient_quota'
  ) {
    return aiQuotaExhausted(
      'The AI provider account has no remaining credit, so the live model is unavailable.',
    );
  }

  if (status === 401 || status === 403) {
    return aiUnavailable('The AI provider rejected the server credentials.');
  }

  if (status === 429) {
    return aiUnavailable(describeRateLimit(providerError));
  }

  if (status === 400 && options.imageRelated) {
    return aiInvalidResponse('The AI service could not read that image.');
  }

  return aiUnavailable('The AI service did not respond in time. Please try again.');
}

export interface TextRequest {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
}

export async function requestTextCompletion(input: TextRequest): Promise<string> {
  const openai = getClient();
  try {
    const response = await withOneRetry('openai text request', () =>
      openai.chat.completions.create(
      {
        model: config.ai.model,
        temperature: 0.5,
        max_tokens: input.maxTokens ?? 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: input.userPrompt },
        ],
      },
      { timeout: config.ai.timeoutMs },
      ),
    );
    const text = response.choices[0]?.message?.content;
    if (!text) throw aiInvalidResponse('The AI service returned an empty result.');
    return text;
  } catch (error) {
    logger.error({ err: error }, 'openai text request failed');
    throw translateProviderError(error);
  }
}
