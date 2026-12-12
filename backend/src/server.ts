import { createApp } from './app';
import { config } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/prisma';
import { logger } from './utils/logger';
import { pruneExpiredSessions } from './services/token.service';

async function main() {
  await connectDatabase();

  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => {
    logger.info(
      {
        port: config.port,
        env: config.env,
        ai: config.ai.enabled ? `openai:${config.ai.model}` : 'demo-fallback',
        storage: config.cloudinary.enabled ? 'cloudinary' : 'local-disk',
        cors: config.allowedOrigins,
      },
      `ReWear API listening on http://localhost:${config.port}`,
    );
  });

  // Housekeeping: expired sessions are pruned hourly.
  const prune = setInterval(() => {
    pruneExpiredSessions().catch((error) => logger.warn({ err: error }, 'session prune failed'));
  }, 60 * 60 * 1000);
  prune.unref();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'shutting down');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    // Do not hang forever on a stuck connection.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    logger.error({ err: reason }, 'unhandled promise rejection');
  });
}

main().catch((error) => {
  logger.error({ err: error }, 'failed to start server');
  process.exit(1);
});
