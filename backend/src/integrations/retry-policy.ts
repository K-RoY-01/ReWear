/**
 * Retry policy for AI provider calls.
 *
 * Kept in its own module, with no configuration or SDK imports, so it can be unit-tested on its own
 * and read by anyone wondering why a failure was or was not retried.
 *
 * The rule that matters: **never retry a timeout.** The browser gives up on an analysis at 60 s
 * (`config.timeouts.ai`), and the server waits `OPENAI_TIMEOUT_MS` (45 s by default) per attempt.
 * Retrying a timeout therefore multiplied the worst case to three attempts — the user saw
 * "The request timed out" exactly when the provider was merely slow. A response that arrives quickly
 * and says "slow down" (429) or "we broke" (5xx) is worth one more try; a silent connection is not.
 */

/** How long to wait before the single permitted retry. Short on purpose: the user is waiting. */
export const RETRY_DELAY_MS = 1_200;

/** Provider errors that are worth exactly one more attempt. */
export function isRetryableProviderError(error: unknown): boolean {
  const candidate = error as { status?: number; name?: string; code?: string };

  // A timeout or a dropped connection will not improve by repeating it.
  if (
    candidate?.name === 'APIConnectionTimeoutError' ||
    candidate?.name === 'APIConnectionError' ||
    candidate?.code === 'ETIMEDOUT' ||
    candidate?.status === 408
  ) {
    return false;
  }

  const status = candidate?.status;
  if (typeof status !== 'number') return false;

  // 429 = rate limited (free tiers do this constantly); 5xx = the provider had a bad moment.
  return status === 429 || status >= 500;
}
