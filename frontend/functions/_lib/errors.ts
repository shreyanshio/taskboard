import { jsonResponse } from './responses';

export class HttpError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly extraHeaders: Record<string, string>;

  constructor(status: number, detail: string, extraHeaders: Record<string, string> = {}) {
    super(detail);
    this.name = 'HttpError';
    this.status = status;
    this.detail = detail;
    this.extraHeaders = extraHeaders;
  }
}

export function toErrorResponse(err: unknown, contextLabel = 'api'): Response {
  if (err instanceof HttpError) {
    return jsonResponse({ detail: err.detail }, err.status, err.extraHeaders);
  }
  const msg = err instanceof Error ? err.name : 'UnknownError';
  console.error(`[${contextLabel}] unhandled error: ${msg}`);
  return jsonResponse({ detail: 'An unexpected server error occurred. Please try again.' }, 500);
}
