import type {IncomingMessage, ServerResponse} from 'node:http';
import {resolveSocialShareUrl} from '../../src/lib/socialShareResolve.ts';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, {error: 'Method not allowed.'});
    return;
  }

  try {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const targetUrl = reqUrl.searchParams.get('url')?.trim() ?? '';
    if (!targetUrl) {
      sendJson(res, 400, {error: 'Missing url parameter.'});
      return;
    }

    const resolvedUrl = await resolveSocialShareUrl(targetUrl);
    if (!resolvedUrl) {
      sendJson(res, 400, {error: 'Unsupported share URL.'});
      return;
    }

    sendJson(res, 200, {resolvedUrl});
  } catch {
    sendJson(res, 500, {error: 'Could not resolve video URL.'});
  }
}
