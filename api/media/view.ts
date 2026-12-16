import type {IncomingMessage, ServerResponse} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {get} from '@vercel/blob';

const SAFE_PROPERTY_BLOB_PATH_REGEX =
  /^properties\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|avif|mp4|webm|mov)$/i;
const INLINE_MEDIA_TYPE_REGEX =
  /^(image\/(jpeg|jpg|png|webp|avif)|video\/(mp4|webm|quicktime))$/i;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function resolveBlobToken(): string {
  const direct =
    process.env.BLOB_READ_WRITE_TOKEN?.trim() ||
    process.env.BLOB_READ_WRITE_TOKEN_READ_WRITE_TOKEN?.trim();
  if (direct) return direct;

  for (const [key, value] of Object.entries(process.env)) {
    if (key.endsWith('_READ_WRITE_TOKEN') && typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.startsWith('vercel_blob_rw_')) {
        return trimmed;
      }
    }
  }
  return '';
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, {error: 'Method not allowed.'});
    return;
  }

  const blobToken = resolveBlobToken();
  if (!blobToken) {
    sendJson(res, 503, {error: 'Vercel Blob storage is not configured.'});
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = reqUrl.searchParams.get('pathname') ?? '';

  // Reject encoded/smuggled URLs or anything outside properties/ media files
  if (
    !pathname ||
    /%|^https?:/.test(pathname) ||
    decodeURIComponent(new URL('https://blob.invalid/' + pathname).pathname) !==
      '/' + pathname ||
    !SAFE_PROPERTY_BLOB_PATH_REGEX.test(pathname)
  ) {
    sendJson(res, 400, {error: 'Invalid media pathname.'});
    return;
  }

  try {
    let result = await get(pathname, {access: 'private', token: blobToken}).catch(
      () => null,
    );
    if (!result || result.statusCode !== 200) {
      result = await get(pathname, {access: 'public', token: blobToken}).catch(
        () => null,
      );
    }

    if (!result || result.statusCode !== 200 || !result.stream) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }

    const contentType = result.blob.contentType || 'application/octet-stream';
    const isSafeInline = INLINE_MEDIA_TYPE_REGEX.test(contentType);

    res.statusCode = 200;
    res.setHeader(
      'Content-Type',
      isSafeInline ? contentType : 'application/octet-stream',
    );
    res.setHeader(
      'Content-Disposition',
      isSafeInline ? 'inline' : 'attachment',
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(
      result.stream as unknown as import('node:stream/web').ReadableStream,
    );
    await pipeline(nodeStream, res);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 404;
      res.end('Not found');
    } else {
      res.end();
    }
  }
}
