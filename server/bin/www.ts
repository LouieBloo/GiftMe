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
  server.close();
  await Promise.allSettled([closeQueue(), disconnect()]);
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
