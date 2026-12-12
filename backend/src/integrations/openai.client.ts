/**
 * OpenAI client.
 *
 * The key never leaves the server. Every call is time-boxed and every failure
 * mode is translated into an `AppError` the API can return safely.
 */
import OpenAI from 'openai';
import { config } from '../config/env';
import { logger } from '../utils/logger';
import { aiInvalidResponse, aiUnavailable } from '../utils/errors';

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!config.ai.apiKey) throw aiUnavailable('No AI provider is configured on the server.');
  if (!client) {
    client = new OpenAI({
      apiKey: config.ai.apiKey,
      timeout: config.ai.timeoutMs,
      maxRetries: 1,
    });
  }
  return client;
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
    const response = await openai.chat.completions.create(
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
              { type: 'image_url', image_url: { url: input.imageUrl, detail: 'low' } },
            ],
          },
        ],
      },
      { timeout: config.ai.timeoutMs },
    );

    const text = response.choices[0]?.message?.content;
    if (!text || text.trim().length === 0) {
      throw aiInvalidResponse('The AI service returned an empty result.');
    }
    return text;
  } catch (error) {
    logger.error({ err: error }, 'openai vision request failed');
    if (error instanceof Error && 'status' in error) {
      const status = (error as { status?: number }).status;
      if (status === 429) {
        throw aiUnavailable('The AI service is rate limited right now. Please try again shortly.');
      }
      if (status === 401 || status === 403) {
        throw aiUnavailable('The AI provider rejected the server credentials.');
      }
      if (status === 400) {
        throw aiInvalidResponse('The AI service could not read that image.');
      }
    }
    throw aiUnavailable('The AI service did not respond in time. Please try again.');
  }
}

export interface TextRequest {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
}

export async function requestTextCompletion(input: TextRequest): Promise<string> {
  const openai = getClient();
  try {
    const response = await openai.chat.completions.create(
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
    );
    const text = response.choices[0]?.message?.content;
    if (!text) throw aiInvalidResponse('The AI service returned an empty result.');
    return text;
  } catch (error) {
    logger.error({ err: error }, 'openai text request failed');
    throw aiUnavailable('The AI service did not respond in time. Please try again.');
  }
}
