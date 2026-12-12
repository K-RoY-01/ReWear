import pino from 'pino';
import { config } from '../config/env';

/**
 * Structured logging. Never log request bodies, credentials, tokens or image
 * data — the redact list below is enforced centrally.
 */
export const logger = pino({
  level: config.isProduction ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.password',
      'req.body.currentPassword',
      'req.body.newPassword',
      'req.body.token',
      'res.headers["set-cookie"]',
      '*.passwordHash',
      '*.tokenHash',
    ],
    censor: '[redacted]',
  },
  transport: config.isProduction
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
});
