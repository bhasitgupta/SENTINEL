export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'DEVICE_ID_REQUIRED'
  | 'AUDIO_TOO_SHORT'
  | 'AUDIO_TOO_LONG'
  | 'AUDIO_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'STT_FAILED'
  | 'TTS_FAILED'
  | 'LLM_FAILED'
  | 'DB_UNAVAILABLE'
  | 'INTERNAL';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  DEVICE_ID_REQUIRED: 400,
  AUDIO_TOO_SHORT: 400,
  AUDIO_TOO_LONG: 400,
  AUDIO_TOO_LARGE: 400,
  UNSUPPORTED_MEDIA_TYPE: 415,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  STT_FAILED: 502,
  TTS_FAILED: 502,
  LLM_FAILED: 502,
  DB_UNAVAILABLE: 503,
  INTERNAL: 500,
};

const RETRYABLE: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  'RATE_LIMITED',
  'STT_FAILED',
  'TTS_FAILED',
  'LLM_FAILED',
  'DB_UNAVAILABLE',
]);

/** Public, user-safe default messages. Never include internal details. */
const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: 'Invalid request',
  DEVICE_ID_REQUIRED: 'Device id header missing or invalid',
  AUDIO_TOO_SHORT: 'Audio is too short',
  AUDIO_TOO_LONG: 'Audio is too long',
  AUDIO_TOO_LARGE: 'Audio file is too large',
  UNSUPPORTED_MEDIA_TYPE: 'Unsupported content type',
  FORBIDDEN: 'Forbidden',
  NOT_FOUND: 'Not found',
  PAYLOAD_TOO_LARGE: 'Request body too large',
  RATE_LIMITED: 'Too many requests, try again shortly',
  STT_FAILED: 'Speech service unavailable',
  TTS_FAILED: 'Voice service unavailable',
  LLM_FAILED: 'Analysis service unavailable',
  DB_UNAVAILABLE: 'Storage unavailable',
  INTERNAL: 'Something went wrong',
};

export interface ValidationIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  readonly issues?: ValidationIssue[];

  constructor(
    code: ErrorCode,
    opts: { message?: string; retryable?: boolean; issues?: ValidationIssue[]; cause?: unknown } = {},
  ) {
    super(opts.message ?? MESSAGES[code], { cause: opts.cause });
    this.name = 'ApiError';
    this.code = code;
    this.status = STATUS[code];
    this.retryable = opts.retryable ?? RETRYABLE.has(code);
    this.issues = opts.issues;
  }

  toBody(): { error: { code: ErrorCode; message: string; retryable: boolean; issues?: ValidationIssue[] } } {
    return {
      error: {
        code: this.code,
        message: this.message,
        retryable: this.retryable,
        ...(this.issues ? { issues: this.issues } : {}),
      },
    };
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}
