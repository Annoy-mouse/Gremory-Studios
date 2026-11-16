import type { AppError, ErrorCode, GremoryApi, Result } from '@shared/ipc.ts';

/** The typed bridge exposed by the preload script. */
export const api: GremoryApi = window.gremory;

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly fields: Record<string, string>;
  constructor(e: AppError) {
    super(e.message);
    this.code = e.code;
    this.fields = e.fields ?? {};
  }
}

/** Awaits an IPC call and throws ApiError on failure. */
export async function unwrap<T>(p: Promise<Result<T>>): Promise<T> {
  let res: Result<T>;
  try {
    res = await p;
  } catch (err) {
    throw new ApiError({ code: 'INTERNAL', message: `Studio could not reach its background process. ${String(err)}` });
  }
  if (!res.ok) throw new ApiError(res.error);
  return res.data;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
