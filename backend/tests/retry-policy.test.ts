import { describe, expect, it } from 'vitest';
import { isRetryableProviderError } from '../src/integrations/retry-policy';

/**
 * The retry decision is the difference between "the live model works" and "the request timed out".
 * A timeout must never be retried: the browser gives up at 60 s, so a second 45 s attempt guarantees
 * the user sees an error instead of the labelled fallback.
 */
describe('AI provider retry policy', () => {
  it('retries a rate limit or a provider fault', () => {
    expect(isRetryableProviderError({ status: 429 })).toBe(true);
    expect(isRetryableProviderError({ status: 500 })).toBe(true);
    expect(isRetryableProviderError({ status: 503 })).toBe(true);
  });

  it('never retries a timeout', () => {
    expect(isRetryableProviderError({ name: 'APIConnectionTimeoutError' })).toBe(false);
    expect(isRetryableProviderError({ status: 408 })).toBe(false);
    expect(isRetryableProviderError({ code: 'ETIMEDOUT' })).toBe(false);
    expect(isRetryableProviderError({ name: 'APIConnectionError' })).toBe(false);
  });

  it('never retries a request the provider will reject again', () => {
    expect(isRetryableProviderError({ status: 400 })).toBe(false);
    expect(isRetryableProviderError({ status: 401 })).toBe(false);
    expect(isRetryableProviderError({ status: 403 })).toBe(false);
    expect(isRetryableProviderError({ status: 404 })).toBe(false);
  });

  it('treats an unknown failure as not retryable', () => {
    expect(isRetryableProviderError(new Error('boom'))).toBe(false);
    expect(isRetryableProviderError(null)).toBe(false);
    expect(isRetryableProviderError(undefined)).toBe(false);
  });
});
