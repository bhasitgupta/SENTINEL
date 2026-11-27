import 'server-only';
import { softConfig } from './env';

type Level = 'debug' | 'info' | 'warn' | 'error';
const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Fields allowed in logs. Never put transcripts, names, phone numbers or LLM text here. */
export type LogFields = Record<string, string | number | boolean | null | undefined>;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
  child(fields: LogFields): Logger;
}

function emit(level: Level, msg: string, base: LogFields, fields?: LogFields): void {
  const min = softConfig().logLevel;
  // Debug output is never emitted in production, even if LOG_LEVEL=debug.
  if (level === 'debug' && process.env.NODE_ENV === 'production') return;
  if (ORDER[level] < ORDER[min]) return;
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...base, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function createLogger(base: LogFields = {}): Logger {
  return {
    debug: (m, f) => emit('debug', m, base, f),
    info: (m, f) => emit('info', m, base, f),
    warn: (m, f) => emit('warn', m, base, f),
    error: (m, f) => emit('error', m, base, f),
    child: (f) => createLogger({ ...base, ...f }),
  };
}

export const log = createLogger();
