import { PrismaClient } from '@prisma/client';
import { config } from '../config/env';
import { logger } from '../utils/logger';

/**
 * Single PrismaClient instance. In development the client is cached on
 * `globalThis` so `tsx watch` reloads do not exhaust the connection pool.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: config.isProduction ? ['error'] : ['error', 'warn'],
  });

if (!config.isProduction) globalForPrisma.prisma = prisma;

export async function connectDatabase() {
  await prisma.$connect();
  logger.info('database connected');
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}

/** Verifies the connection is usable (used by the health endpoint). */
export async function databaseHealthy(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error({ err: error }, 'database health check failed');
    return false;
  }
}
