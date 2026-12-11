#!/usr/bin/env node
import http from 'node:http';
import config, { assertConfig } from '../config/main-app-config.js';

// Validate configuration before loading anything that reads it, so a missing variable gives a clear message.
try {
  assertConfig(config);
} catch (err) {
  console.error('Failed to start:', (err as Error).message);
  process.exit(1);
}

const { connect, disconnect } = await import('../src/database/main-database.js');
const { logError, flushLogs } = await import('../src/lib/logger.js');

// Registered before anything async starts. An unhandled rejection is not handled separately: Node turns it into an
// uncaught exception (keeping its default crash behaviour), which lands here with origin 'unhandledRejection'.
let crashing = false;
process.on('uncaughtException', async (err, origin) => {
  if (crashing) return;
  crashing = true;
  logError('process', err, { context: { origin } });
  // give the log write a moment to land, then exit as Node would have
  await Promise.race([flushLogs(), new Promise(resolve => setTimeout(resolve, 2000))]);
  process.exit(1);
});
const { startWorker, closeQueue } = await import('../src/queue/queue-service.js');
const { default: app } = await import('../app.js');

try {
  await connect();
} catch (err) {
  console.error('Failed to start:', (err as Error).message);
  process.exit(1);
}

startWorker();

const port = Number(process.env.PORT) || 3000;
const server = http.createServer(app);

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.syscall !== 'listen') throw error;
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use` : error.message);
  process.exit(1);
});
server.listen(port, () => console.log(`Listening on port ${port}`));

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);
  // stop accepting requests and wait (bounded) for in-flight ones, so their errors are logged before we flush
  await Promise.race([
    new Promise<void>(resolve => { server.close(() => resolve()); server.closeIdleConnections(); }),
    new Promise(resolve => setTimeout(resolve, 10_000))
  ]);
  await Promise.allSettled([closeQueue()]);
  await Promise.allSettled([flushLogs()]);
  await Promise.allSettled([disconnect()]);
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
