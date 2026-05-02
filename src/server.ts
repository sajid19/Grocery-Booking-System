import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './prisma/client';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`[server] listening on port ${env.PORT} (${env.NODE_ENV})`);
});

const shutdown = async (signal: string) => {
  console.log(`[server] received ${signal}, shutting down`);
  server.close(() => {
    console.log('[server] http server closed');
  });
  try {
    await prisma.$disconnect();
  } catch (err) {
    console.error('[server] error disconnecting prisma', err);
  }
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[server] unhandled rejection', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[server] uncaught exception', err);
  process.exit(1);
});
