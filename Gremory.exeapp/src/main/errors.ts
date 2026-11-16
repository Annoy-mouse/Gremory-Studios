import type { AppError, ErrorCode, Result } from '../shared/ipc.ts';

/** An expected failure with a message that is safe to show to the user. */
export class AppFailure extends Error {
  readonly code: ErrorCode;
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.code = code;
    this.fields = fields;
  }
}

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

/** Converts any thrown value into a Result. Unexpected errors are logged and given a generic message. */
export function toFailure(err: unknown, context: string): { ok: false; error: AppError } {
  if (err instanceof AppFailure) {
    return { ok: false, error: { code: err.code, message: err.message, fields: err.fields } };
  }
  console.error(`[gremory-studio] ${context} failed:`, err);
  const message = describeIoError(err) ?? 'Something went wrong. Details were written to the application log.';
  return { ok: false, error: { code: describeIoError(err) ? 'IO_ERROR' : 'INTERNAL', message } };
}

/** Turns common Node file-system error codes into plain language. */
export function describeIoError(err: unknown): string | undefined {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  switch (code) {
    case 'EACCES':
    case 'EPERM':
      return 'Windows denied access to that location. Choose a folder you can write to.';
    case 'ENOSPC':
      return 'The disk is full.';
    case 'ENOENT':
      return 'That file or folder no longer exists.';
    case 'EBUSY':
      return 'The file is in use by another program. Close it and try again.';
    case 'EROFS':
      return 'That location is read-only.';
    default:
      return undefined;
  }
}
