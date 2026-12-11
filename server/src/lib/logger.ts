import type { Request } from 'express';
import mongoose from 'mongoose';
import config from '../../config/main-app-config.js';
import ApplicationLog from '../models/application-log.js';

type Level = 'error' | 'warn';

const SENSITIVE = /pass(word)?|token|secret|authorization|cookie|api[-_]?key|hash/i;
const MAX_STRING = 2000;
const MAX_STACK = 8000;
const MAX_DEPTH = 4;

/** Masks secrets that appear inside free text: URL credentials, bearer tokens, JWTs. */
export function scrub(text: string): string {
  return text
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1[redacted]@')
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[redacted-jwt]');
}

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** Copies a value for storage: hides sensitive keys, scrubs strings, flattens errors and special types, caps depth. */
export function redact(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return truncate(scrub(value), MAX_STRING);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  if (value instanceof RegExp) return String(value);
  if (Buffer.isBuffer(value) || ArrayBuffer.isView(value)) return `[Buffer ${value.byteLength} bytes]`;
  if (value instanceof Error) return { name: value.name, message: redact(value.message) };
  if (typeof (value as { toHexString?: unknown }).toHexString === 'function') {
    return (value as { toHexString(): string }).toHexString(); // ObjectId
  }
  if (depth >= MAX_DEPTH) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 20).map(v => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE.test(key) ? '[redacted]' : redact(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

/** The request path without secrets: the matched route pattern when there is one, never a raw share token. */
export function safePath(req: Request): string {
  const route = typeof req.route?.path === 'string' ? req.route.path : undefined;
  const path = route ? `${req.baseUrl ?? ''}${route}` : `${req.baseUrl ?? ''}${req.path}`;
  return path.replace(/\/(shared|l)\/[^/?#]+/g, '/$1/:token');
}

function describe(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) return { message: err.message || err.name || 'Error', stack: err.stack };
  if (typeof err === 'string') return { message: err || '(empty message)' };
  try {
    return { message: (JSON.stringify(redact(err)) ?? String(err)) || '(empty message)' };
  } catch {
    return { message: String(err) };
  }
}

export interface LogOptions {
  /** Extra details about what was happening. Sensitive keys are redacted. */
  context?: Record<string, unknown>;
  /** The request being handled, if any. */
  req?: Request;
  status?: number;
}

const pending = new Set<Promise<unknown>>();

/** Resolves once every log write started so far has finished (used before exiting the process). */
export async function flushLogs() {
  await Promise.allSettled([...pending]);
}

function write(level: Level, source: string, err: unknown, options: LogOptions = {}) {
  const { message, stack } = describe(err);
  const safeMessage = truncate(scrub(message), MAX_STRING);
  const safeStack = stack ? truncate(scrub(stack), MAX_STACK) : undefined;
  const { req } = options;
  const context = options.context ? redact(options.context) : undefined;

  // stdout stays the first line of defence (and is all we have if Mongo is down); same redaction as the DB copy
  const line = [`[${source}]`, safeStack ?? safeMessage];
  if (req) line.push(`${req.method} ${safePath(req)}${options.status ? ` -> ${options.status}` : ''}`);
  if (context) line.push(JSON.stringify(context));
  (level === 'warn' ? console.warn : console.error)(...line);

  if (config.env === 'test' || mongoose.connection.readyState !== 1) return;

  const promise = ApplicationLog.create({
    level,
    source,
    message: safeMessage,
    stack: safeStack,
    context,
    request: req
      ? { method: req.method, path: safePath(req), status: options.status, userId: req.credentials?._id ? String(req.credentials._id) : undefined }
      : undefined
  }).catch((writeErr) => {
    console.error('[logger] could not store log entry:', (writeErr as Error).message);
  });
  pending.add(promise);
  promise.finally(() => pending.delete(promise));
}

/** Records something that went wrong. Fire-and-forget and never throws. */
export function logError(source: string, err: unknown, options?: LogOptions) {
  try { write('error', source, err, options); } catch { /* logging must never break the caller */ }
}

/** Records something suspicious that isn't a failure. Fire-and-forget and never throws. */
export function logWarn(source: string, err: unknown, options?: LogOptions) {
  try { write('warn', source, err, options); } catch { /* logging must never break the caller */ }
}
