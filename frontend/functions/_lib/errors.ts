import { jsonResponse } from './responses';

export class HttpError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'HttpError';
    this.status = status;
    this.detail = detail;
  }
}

export function toErrorResponse(err: unknown, contextLabel = 'api'): Response {
  if (err instanceof HttpError) {
    return jsonResponse({ detail: err.detail }, err.status);
  }
  const msg = err instanceof Error ? err.name : 'UnknownError';
  console.error(`[${contextLabel}] unhandled error: ${msg}`);
  return jsonResponse({ detail: 'An unexpected server error occurred. Please try again.' }, 500);
}
