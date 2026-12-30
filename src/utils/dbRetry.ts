const TRANSIENT_PG_CODES = new Set([
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08003', // connection_does_not_exist
  '08006', // connection_failure
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
]);

const TRANSIENT_MESSAGE_PATTERNS = [
  'connection terminated unexpectedly',
  'connection terminated',
  'terminating connection due to administrator command',
  'server closed the connection unexpectedly',
  'socket hang up',
  'client has encountered a connection error',
  'connection timeout',
];

function extractErrorChain(error: unknown): Array<{ code?: string; message: string }> {
  const chain: Array<{ code?: string; message: string }> = [];
  let current: unknown = error;
  let depth = 0;

  while (current && typeof current === 'object' && depth < 5) {
    const rec = current as Record<string, unknown>;
    const code = typeof rec.code === 'string' ? rec.code : undefined;
    const message = typeof rec.message === 'string' ? rec.message : '';
    chain.push({ code, message });
    current = rec.cause;
    depth += 1;
  }

  if (typeof error === 'string') {
    chain.push({ message: error });
  }

  return chain;
}

export function isTransientPgConnectionError(error: unknown): boolean {
  const chain = extractErrorChain(error);
  for (const item of chain) {
    if (item.code && TRANSIENT_PG_CODES.has(item.code.toUpperCase())) {
      return true;
    }
    const lower = item.message.toLowerCase();
    if (TRANSIENT_MESSAGE_PATTERNS.some((pattern) => lower.includes(pattern))) {
      return true;
    }
  }
  return false;
}

export interface DbRetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Bounded transient connection recovery for Cloud SQL scale-to-zero wakeup or
 * dropped proxy sockets. Never exceeds 3 attempts, uses >= 500ms backoff with
 * jitter, and never retries schema, constraint, or auth errors.
 */
export async function withTransientDbRetry<T>(
  operation: () => Promise<T>,
  options: DbRetryOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(3, options.maxAttempts ?? 2));
  const baseDelayMs = Math.max(500, options.baseDelayMs ?? 600);
  const sleepFn = options.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientPgConnectionError(error)) {
        throw error;
      }
      const jitterMs = Math.floor(Math.random() * 180);
      const delayMs = baseDelayMs * attempt + jitterMs;
      await sleepFn(delayMs);
    }
  }

  throw lastError;
}
