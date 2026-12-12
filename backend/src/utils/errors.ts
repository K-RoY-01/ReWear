/**
 * Typed application errors.
 *
 * Anything thrown that is an `AppError` is safe to show to a client: it carries
 * a stable machine-readable `code` and an operator-written message. Everything
 * else is treated as an unexpected failure and is rewritten to a generic
 * message before it reaches a response body.
 */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'AI_UNAVAILABLE'
  | 'AI_QUOTA_EXHAUSTED'
  | 'AI_INVALID_RESPONSE'
  | 'UPLOAD_FAILED'
  | 'DATABASE_ERROR'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;
  readonly expose: boolean;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    options: { details?: unknown; expose?: boolean } = {},
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = options.details;
    this.expose = options.expose ?? true;
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new AppError(400, 'VALIDATION_ERROR', message, { details });

export const unauthorized = (message = 'Please sign in to continue.') =>
  new AppError(401, 'UNAUTHORIZED', message);

export const forbidden = (message = 'You do not have permission to do that.') =>
  new AppError(403, 'FORBIDDEN', message);

export const notFound = (message = 'We could not find that record.') =>
  new AppError(404, 'NOT_FOUND', message);

export const conflict = (message: string, details?: unknown) =>
  new AppError(409, 'CONFLICT', message, { details });

export const tooManyRequests = (message = 'Too many requests. Please slow down and try again.') =>
  new AppError(429, 'RATE_LIMITED', message);

export const aiUnavailable = (message = 'The AI service is unavailable right now.') =>
  new AppError(503, 'AI_UNAVAILABLE', message);

/**
 * The provider answered, but refused on billing. Retrying cannot fix this, so it
 * is deliberately a different code from a rate limit.
 */
export const aiQuotaExhausted = (
  message = 'The AI provider account has no remaining credit.',
) => new AppError(503, 'AI_QUOTA_EXHAUSTED', message);

export const aiInvalidResponse = (message = 'The AI service returned an unusable result.') =>
  new AppError(502, 'AI_INVALID_RESPONSE', message);

export const uploadFailed = (message = 'That image could not be stored.') =>
  new AppError(502, 'UPLOAD_FAILED', message);
