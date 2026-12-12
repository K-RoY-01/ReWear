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
    logger.warn({ err: error }, `${label}: provider asked us to retry; waiting ${RETRY_DELAY_MS}ms`);
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return run();
  }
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
    return aiUnavailable('The AI service is rate limited right now. Please try again shortly.');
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
