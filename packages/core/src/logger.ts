export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogFields = Record<string, unknown>;

export type Logger = {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
};

const SECRET_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|api[_-]?key|apikey|credential|cookie)/i;

/** Entfernt Secrets rekursiv aus Log-Feldern (Metadaten bleiben erhalten). */
export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[max-depth]';
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1));
  }
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    result[key] = SECRET_KEY_PATTERN.test(key) ? '[redacted]' : redact(entry, depth + 1);
  }
  return result;
}

function write(level: LogLevel, service: string, message: string, fields: LogFields): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    service,
    message,
    ...(redact(fields) as LogFields),
  });
  if (level === 'error' || level === 'warn') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export function createLogger(service: string, bindings: LogFields = {}): Logger {
  return {
    debug(message, fields = {}) {
      if (process.env.LOG_LEVEL === 'debug') {
        write('debug', service, message, { ...bindings, ...fields });
      }
    },
    info(message, fields = {}) {
      write('info', service, message, { ...bindings, ...fields });
    },
    warn(message, fields = {}) {
      write('warn', service, message, { ...bindings, ...fields });
    },
    error(message, fields = {}) {
      write('error', service, message, { ...bindings, ...fields });
    },
    child(extra: LogFields) {
      return createLogger(service, { ...bindings, ...extra });
    },
  };
}
