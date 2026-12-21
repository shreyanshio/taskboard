import { HttpError } from './errors';

export const MAX_JSON_BODY_BYTES = 64 * 1024;

export function decodeSegmentSafe(rawSegment: string, label: string): string {
  if (!rawSegment) {
    throw new HttpError(404, `${label} route not found`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSegment);
  } catch {
    throw new HttpError(400, `Malformed ${label} path encoding`);
  }
  if (
    !decoded ||
    decoded.includes('/') ||
    decoded.includes('\\') ||
    decoded.includes('..') ||
    decoded.includes('\0')
  ) {
    throw new HttpError(400, `Invalid ${label} path`);
  }
  return decoded;
}

export function canonicalizePathname(rawPath: string): string {
  if (/%2f|%5c/i.test(rawPath)) {
    throw new HttpError(400, 'Encoded path separators are not allowed');
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    throw new HttpError(400, 'Malformed request path encoding');
  }
  if (decoded.includes('\0') || decoded.includes('\\') || decoded.split('/').includes('..')) {
    throw new HttpError(400, 'Invalid request path');
  }
  // Collapse consecutive slashes and strip trailing slashes for consistent policy matching
  const collapsed = decoded.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return collapsed || '/';
}

/**
 * Reads and parses a JSON request body with a strict streaming UTF-8 byte cap.
 * Does not rely solely on client-supplied Content-Length headers.
 */
export async function parseJsonBody(
  request: Request,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<unknown> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.includes('application/json') && !contentType.includes('+json')) {
    throw new HttpError(415, 'Content-Type must be application/json');
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const len = Number(contentLengthHeader);
    if (!Number.isFinite(len) || len < 0 || len > maxBytes) {
      throw new HttpError(413, 'Request payload exceeds maximum allowed size');
    }
  }

  if (!request.body) {
    throw new HttpError(400, 'Request body is required');
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel('Payload exceeded maximum allowed size');
      throw new HttpError(413, 'Request payload exceeds maximum allowed size');
    }
    chunks.push(value);
  }

  if (totalBytes === 0) {
    throw new HttpError(400, 'Request body is required');
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
  } catch {
    throw new HttpError(400, 'Request body must be valid UTF-8');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON request body');
  }
}
